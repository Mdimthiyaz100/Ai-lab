import fs from 'fs';
import path from 'path';
import type { RagChunk, RagDocument, RetrievedChunk } from './types';
import {
  deleteRemoteDocument,
  insertRemoteVectors,
  isCloudflareRagConfigured,
  listRemoteDocuments,
  searchRemoteVectors,
  upsertRemoteDocument,
} from './cloudflare-client';

interface RagStoreData {
  documents: RagDocument[];
  chunks: RagChunk[];
}

const STORE_DIR = path.join(process.cwd(), '.data');
const STORE_PATH = path.join(STORE_DIR, 'rag-store.json');

function assertLocalFallbackAllowed(): void {
  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      'Cloudflare RAG Worker (RAG_WORKER_URL / RAG_WORKER_SECRET) must be configured in production.'
    );
  }
}

function readStore(): RagStoreData {
  try {
    if (!fs.existsSync(STORE_PATH)) {
      return { documents: [], chunks: [] };
    }
    const raw = fs.readFileSync(STORE_PATH, 'utf-8');
    const parsed = JSON.parse(raw) as RagStoreData;
    return {
      documents: Array.isArray(parsed.documents) ? parsed.documents : [],
      chunks: Array.isArray(parsed.chunks) ? parsed.chunks : [],
    };
  } catch {
    return { documents: [], chunks: [] };
  }
}

function writeStore(data: RagStoreData): void {
  if (!fs.existsSync(STORE_DIR)) {
    fs.mkdirSync(STORE_DIR, { recursive: true });
  }
  fs.writeFileSync(STORE_PATH, JSON.stringify(data, null, 2), 'utf-8');
}

function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length || a.length === 0) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

export async function listDocuments(userId: string): Promise<RagDocument[]> {
  if (isCloudflareRagConfigured()) {
    return listRemoteDocuments(userId);
  }
  assertLocalFallbackAllowed();
  const store = readStore();
  return store.documents
    .filter((d) => d.userId === userId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function upsertDocument(doc: RagDocument): Promise<void> {
  if (isCloudflareRagConfigured()) {
    await upsertRemoteDocument(doc);
    return;
  }
  assertLocalFallbackAllowed();
  const store = readStore();
  const idx = store.documents.findIndex(
    (d) => d.id === doc.id && d.userId === doc.userId
  );
  if (idx >= 0) {
    store.documents[idx] = doc;
  } else {
    store.documents.push(doc);
  }
  writeStore(store);
}

export async function replaceDocumentChunks(
  userId: string,
  documentId: string,
  chunks: RagChunk[]
): Promise<void> {
  if (isCloudflareRagConfigured()) {
    const filename = chunks[0]?.filename ?? 'document';
    await insertRemoteVectors({ userId, documentId, filename, chunks });
    return;
  }
  assertLocalFallbackAllowed();
  const store = readStore();
  store.chunks = store.chunks.filter(
    (c) => !(c.userId === userId && c.documentId === documentId)
  );
  store.chunks.push(...chunks);
  writeStore(store);
}

export async function deleteDocument(
  userId: string,
  documentId: string
): Promise<boolean> {
  if (isCloudflareRagConfigured()) {
    return deleteRemoteDocument(userId, documentId);
  }
  assertLocalFallbackAllowed();
  const store = readStore();
  const before = store.documents.length;
  store.documents = store.documents.filter(
    (d) => !(d.id === documentId && d.userId === userId)
  );
  store.chunks = store.chunks.filter(
    (c) => !(c.documentId === documentId && c.userId === userId)
  );
  writeStore(store);
  return store.documents.length < before;
}

export async function searchVectors(params: {
  userId: string;
  queryEmbedding: number[];
  documentIds?: string[];
  topK?: number;
  minScore?: number;
}): Promise<RetrievedChunk[]> {
  const { userId, queryEmbedding, documentIds, topK = 5, minScore = 0.2 } =
    params;

  if (isCloudflareRagConfigured()) {
    const results = await searchRemoteVectors({
      userId,
      queryEmbedding,
      documentIds,
      topK,
    });
    return results.filter((r) => r.score >= minScore);
  }

  assertLocalFallbackAllowed();
  const store = readStore();
  const allowedDocSet =
    documentIds && documentIds.length > 0 ? new Set(documentIds) : null;

  const scored: RetrievedChunk[] = [];
  for (const chunk of store.chunks) {
    if (chunk.userId !== userId) continue;
    if (allowedDocSet && !allowedDocSet.has(chunk.documentId)) continue;

    const score = cosineSimilarity(queryEmbedding, chunk.embedding);
    if (score >= minScore) {
      scored.push({
        id: chunk.id,
        documentId: chunk.documentId,
        filename: chunk.filename,
        chunkIndex: chunk.chunkIndex,
        pageNumber: chunk.pageNumber,
        content: chunk.content,
        score,
      });
    }
  }

  return scored.sort((a, b) => b.score - a.score).slice(0, topK);
}
