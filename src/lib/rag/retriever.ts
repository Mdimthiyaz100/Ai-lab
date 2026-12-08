import { generateEmbeddings } from './embeddings';
import { searchVectors } from './vector-store';
import type { RetrievedChunk } from './types';

export async function retrieveRelevantChunks(params: {
  userId: string;
  query: string;
  documentIds?: string[];
  topK?: number;
  minScore?: number;
}): Promise<RetrievedChunk[]> {
  const [queryEmbedding] = await generateEmbeddings([params.query]);
  if (!queryEmbedding) return [];

  return searchVectors({
    userId: params.userId,
    queryEmbedding,
    documentIds: params.documentIds,
    topK: params.topK ?? 5,
    minScore: params.minScore ?? 0.2,
  });
}
