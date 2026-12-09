export interface Env {
  DB: D1Database;
  VECTORIZE: VectorizeIndex;
  API_SECRET: string;
}

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function isAuthorized(req: Request, env: Env): boolean {
  const auth = req.headers.get('Authorization') || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  return Boolean(env.API_SECRET && token && token === env.API_SECRET);
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    const path = url.pathname;

    if (req.method === 'GET' && path === '/health') {
      try {
        await env.DB.prepare('SELECT 1').first();
        return json({ ok: true, db: 'connected', vectorize: 'bound' });
      } catch {
        return json({ ok: false, error: 'Database health check failed' }, 500);
      }
    }

    if (!isAuthorized(req, env)) {
      return json({ error: 'Unauthorized' }, 401);
    }

    const contentLength = Number(req.headers.get('content-length') || 0);
    if (contentLength > 5 * 1024 * 1024) {
      return json({ error: 'Payload too large (max 5 MB)' }, 413);
    }

    // GET /documents?userId=...
    if (req.method === 'GET' && path === '/documents') {
      const userId = url.searchParams.get('userId')?.trim();
      if (!userId) return json({ error: 'userId is required' }, 400);

      const { results } = await env.DB.prepare(
        'SELECT * FROM rag_documents WHERE user_id = ? ORDER BY created_at DESC'
      )
        .bind(userId)
        .all();
      return json({ success: true, documents: results });
    }

    // POST /documents
    if (req.method === 'POST' && path === '/documents') {
      const doc = (await req.json()) as {
        id: string;
        userId: string;
        filename: string;
        fileType: string;
        fileSize: number;
        status: string;
        totalChunks: number;
        errorMessage?: string;
        createdAt: string;
        updatedAt: string;
      };

      if (!doc.id || !doc.userId || !doc.filename) {
        return json({ error: 'Invalid document payload' }, 400);
      }

      await env.DB.prepare(
        `INSERT INTO rag_documents (id, user_id, filename, file_type, file_size, status, total_chunks, error_message, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           status = excluded.status,
           total_chunks = excluded.total_chunks,
           error_message = excluded.error_message,
           updated_at = excluded.updated_at`
      )
        .bind(
          doc.id,
          doc.userId,
          doc.filename,
          doc.fileType,
          doc.fileSize,
          doc.status,
          doc.totalChunks ?? 0,
          doc.errorMessage ?? null,
          doc.createdAt,
          doc.updatedAt
        )
        .run();

      return json({ success: true, id: doc.id });
    }

    // DELETE /documents/:id?userId=...
    if (req.method === 'DELETE' && path.startsWith('/documents/')) {
      const id = path.slice('/documents/'.length).trim();
      const userId = url.searchParams.get('userId')?.trim();
      if (!id || !userId) {
        return json({ error: 'id and userId are required' }, 400);
      }

      const { results: chunkRows } = await env.DB.prepare(
        'SELECT vector_id FROM rag_chunks WHERE document_id = ? AND user_id = ?'
      )
        .bind(id, userId)
        .all<{ vector_id: string }>();

      const vectorIds = chunkRows.map((r) => r.vector_id).filter(Boolean);
      if (vectorIds.length > 0) {
        await env.VECTORIZE.deleteByIds(vectorIds);
      }

      const res = await env.DB.prepare(
        'DELETE FROM rag_documents WHERE id = ? AND user_id = ?'
      )
        .bind(id, userId)
        .run();

      return json({ success: true, deleted: (res.meta?.changes ?? 0) > 0 });
    }

    // POST /vectors/insert
    if (req.method === 'POST' && path === '/vectors/insert') {
      const body = (await req.json()) as {
        userId: string;
        documentId: string;
        filename: string;
        chunks: Array<{
          id: string;
          chunkIndex: number;
          pageNumber?: number;
          content: string;
          embedding: number[];
        }>;
      };

      if (!body.userId || !body.documentId || !Array.isArray(body.chunks)) {
        return json({ error: 'Invalid vector insert payload' }, 400);
      }

      const vectors = body.chunks.map((c) => ({
        id: c.id,
        values: c.embedding,
        metadata: {
          userId: body.userId,
          documentId: body.documentId,
          filename: body.filename,
          chunkIndex: c.chunkIndex,
          pageNumber: c.pageNumber ?? 0,
        },
      }));

      if (vectors.length > 0) {
        await env.VECTORIZE.upsert(vectors);
      }

      const now = new Date().toISOString();
      const stmts = body.chunks.map((c) =>
        env.DB.prepare(
          `INSERT INTO rag_chunks (id, document_id, user_id, chunk_index, vector_id, page_number, content, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(document_id, chunk_index) DO UPDATE SET
             content = excluded.content,
             vector_id = excluded.vector_id`
        ).bind(
          c.id,
          body.documentId,
          body.userId,
          c.chunkIndex,
          c.id,
          c.pageNumber ?? null,
          c.content,
          now
        )
      );

      if (stmts.length > 0) {
        await env.DB.batch(stmts);
      }

      return json({ success: true, inserted: vectors.length });
    }

    // POST /vectors/search
    if (req.method === 'POST' && path === '/vectors/search') {
      const body = (await req.json()) as {
        userId: string;
        queryEmbedding: number[];
        documentIds?: string[];
        topK?: number;
      };

      if (
        !body.userId ||
        !Array.isArray(body.queryEmbedding) ||
        body.queryEmbedding.length !== 768 ||
        !body.queryEmbedding.every((v) => typeof v === 'number' && Number.isFinite(v))
      ) {
        return json({ error: 'Invalid search payload (expected 768-dim finite embedding)' }, 400);
      }

      const requestedTopK = body.topK ?? 5;
      const hasDocFilter = Boolean(body.documentIds && body.documentIds.length > 0);
      const matches = await env.VECTORIZE.query(body.queryEmbedding, {
        topK: hasDocFilter ? Math.min(20, requestedTopK * 4) : requestedTopK,
        filter: { userId: body.userId },
        returnMetadata: 'all',
      });

      const allowedDocs =
        body.documentIds && body.documentIds.length > 0
          ? new Set(body.documentIds)
          : null;

      const filteredIds = matches.matches
        .filter((m) => {
          const docId = String(m.metadata?.documentId ?? '');
          return !allowedDocs || allowedDocs.has(docId);
        })
        .map((m) => ({ id: m.id, score: m.score }));

      if (filteredIds.length === 0) {
        return json({ success: true, results: [] });
      }

      const placeholders = filteredIds.map(() => '?').join(',');
      const { results: rows } = await env.DB.prepare(
        `SELECT c.id, c.document_id, c.chunk_index, c.page_number, c.content, d.filename
         FROM rag_chunks c
         JOIN rag_documents d ON c.document_id = d.id
         WHERE c.user_id = ? AND c.id IN (${placeholders})`
      )
        .bind(body.userId, ...filteredIds.map((f) => f.id))
        .all<{
          id: string;
          document_id: string;
          chunk_index: number;
          page_number: number | null;
          content: string;
          filename: string;
        }>();

      const scoreMap = new Map(filteredIds.map((f) => [f.id, f.score]));
      const results = rows
        .map((r) => ({
          id: r.id,
          documentId: r.document_id,
          filename: r.filename,
          chunkIndex: r.chunk_index,
          pageNumber: r.page_number ?? undefined,
          content: r.content,
          score: scoreMap.get(r.id) ?? 0,
        }))
        .sort((a, b) => b.score - a.score);

      return json({ success: true, results });
    }

    // POST /vectors/delete
    if (req.method === 'POST' && path === '/vectors/delete') {
      const body = (await req.json()) as { userId?: string; vectorIds: string[] };
      if (!Array.isArray(body.vectorIds) || body.vectorIds.length === 0) {
        return json({ error: 'vectorIds array is required' }, 400);
      }
      if (body.userId) {
        const placeholders = body.vectorIds.map(() => '?').join(',');
        const { results } = await env.DB.prepare(
          `SELECT id FROM rag_chunks WHERE user_id = ? AND id IN (${placeholders})`
        )
          .bind(body.userId, ...body.vectorIds)
          .all<{ id: string }>();
        const ownedIds = results.map((r) => r.id);
        if (ownedIds.length === 0) {
          return json({ success: true, deleted: 0 });
        }
        await env.VECTORIZE.deleteByIds(ownedIds);
        return json({ success: true, deleted: ownedIds.length });
      }
      await env.VECTORIZE.deleteByIds(body.vectorIds);
      return json({ success: true, deleted: body.vectorIds.length });
    }

    return json({ error: 'Not found' }, 404);
  },
};
