import fs from 'fs';
import path from 'path';
import type { RagChunk, RagDocument, RetrievedChunk } from './types';

interface RagStoreData {
  documents: RagDocument[];
  chunks: RagChunk[];
}

const STORE_DIR = path.join(process.cwd(), '.data');
const STORE_PATH = path.join(STORE_DIR, 'rag-store.json');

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

export function listDocuments(userId: string): RagDocument[] {
  const store = readStore();
  return store.documents
    .filter((d) => d.userId === userId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function upsertDocument(doc: RagDocument): void {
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

export function replaceDocumentChunks(
  userId: string,
  documentId: string,
  chunks: RagChunk[]
): void {
  const store = readStore();
  store.chunks = store.chunks.filter(
    (c) => !(c.userId === userId && c.documentId === documentId)
  );
  store.chunks.push(...chunks);
  writeStore(store);
}

export function deleteDocument(userId: string, documentId: string): boolean {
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

export function searchVectors(params: {
  userId: string;
  queryEmbedding: number[];
  documentIds?: string[];
  topK?: number;
  minScore?: number;
}): RetrievedChunk[] {
  const { userId, queryEmbedding, documentIds, topK = 5, minScore = 0.2 } =
    params;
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
