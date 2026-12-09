import type { RagChunk, RagDocument, RetrievedChunk } from './types';

function getWorkerConfig() {
  const url = process.env.RAG_WORKER_URL?.trim().replace(/\/+$/, '');
  const secret = process.env.RAG_WORKER_SECRET?.trim();
  if (!url || !secret) {
    return null;
  }
  return { url, secret };
}

export function isCloudflareRagConfigured(): boolean {
  return getWorkerConfig() !== null;
}

async function workerFetch<T>(
  path: string,
  init: RequestInit = {}
): Promise<T> {
  const cfg = getWorkerConfig();
  if (!cfg) {
    throw new Error('RAG_WORKER_URL or RAG_WORKER_SECRET is not configured.');
  }

  const res = await fetch(`${cfg.url}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${cfg.secret}`,
      'Content-Type': 'application/json',
      ...(init.headers ?? {}),
    },
    signal: AbortSignal.timeout(20_000),
  });

  const data = (await res.json().catch(() => null)) as
    | (T & { error?: string })
    | null;

  if (!res.ok || !data) {
    throw new Error(
      data?.error || `Cloudflare RAG Worker returned HTTP ${res.status}.`
    );
  }

  return data;
}

export async function checkWorkerHealth() {
  return workerFetch<{ ok: boolean; db: string; vectorize: string }>(
    '/health',
    { method: 'GET' }
  );
}

type RawRemoteDocument = Partial<RagDocument> & {
  user_id?: string;
  file_type?: string;
  file_size?: number | string | null;
  total_chunks?: number | string | null;
  error_message?: string | null;
  created_at?: string;
  updated_at?: string;
};

function normalizeRemoteDocument(raw: RawRemoteDocument): RagDocument {
  const fileSize = Number(raw.fileSize ?? raw.file_size ?? 0);
  const totalChunks = Number(raw.totalChunks ?? raw.total_chunks ?? 0);
  return {
    id: String(raw.id ?? ''),
    userId: String(raw.userId ?? raw.user_id ?? ''),
    filename: String(raw.filename ?? 'Untitled'),
    fileType: String(raw.fileType ?? raw.file_type ?? ''),
    fileSize: Number.isFinite(fileSize) && fileSize >= 0 ? fileSize : 0,
    status: (raw.status as RagDocument['status']) ?? 'Pending',
    totalChunks: Number.isFinite(totalChunks) && totalChunks >= 0 ? totalChunks : 0,
    errorMessage: raw.errorMessage ?? raw.error_message ?? undefined,
    createdAt: String(raw.createdAt ?? raw.created_at ?? new Date().toISOString()),
    updatedAt: String(raw.updatedAt ?? raw.updated_at ?? new Date().toISOString()),
  };
}

export async function listRemoteDocuments(
  userId: string
): Promise<RagDocument[]> {
  const data = await workerFetch<{ documents: RawRemoteDocument[] }>(
    `/documents?userId=${encodeURIComponent(userId)}`,
    { method: 'GET' }
  );
  return (data.documents ?? []).map(normalizeRemoteDocument);
}

export async function upsertRemoteDocument(doc: RagDocument): Promise<void> {
  await workerFetch('/documents', {
    method: 'POST',
    body: JSON.stringify(doc),
  });
}

export async function deleteRemoteDocument(
  userId: string,
  documentId: string
): Promise<boolean> {
  const data = await workerFetch<{ deleted: boolean }>(
    `/documents/${encodeURIComponent(documentId)}?userId=${encodeURIComponent(userId)}`,
    { method: 'DELETE' }
  );
  return Boolean(data.deleted);
}

export async function insertRemoteVectors(params: {
  userId: string;
  documentId: string;
  filename: string;
  chunks: RagChunk[];
}): Promise<void> {
  await workerFetch('/vectors/insert', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export async function searchRemoteVectors(params: {
  userId: string;
  queryEmbedding: number[];
  documentIds?: string[];
  topK?: number;
}): Promise<RetrievedChunk[]> {
  const data = await workerFetch<{ results: RetrievedChunk[] }>(
    '/vectors/search',
    {
      method: 'POST',
      body: JSON.stringify(params),
    }
  );
  return data.results ?? [];
}
