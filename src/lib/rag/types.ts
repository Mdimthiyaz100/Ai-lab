export type IngestionStatus =
  | 'Uploaded'
  | 'Extracting Text'
  | 'Chunking'
  | 'Generating Embeddings'
  | 'Indexing'
  | 'Completed'
  | 'Failed';

export interface RagDocument {
  id: string;
  userId: string;
  filename: string;
  fileType: string;
  fileSize: number;
  status: IngestionStatus;
  totalChunks: number;
  errorMessage?: string;
  createdAt: string;
  updatedAt: string;
}

export interface RagChunk {
  id: string;
  userId: string;
  documentId: string;
  filename: string;
  chunkIndex: number;
  pageNumber?: number;
  content: string;
  embedding: number[];
}

export interface RetrievedChunk {
  id: string;
  documentId: string;
  filename: string;
  chunkIndex: number;
  pageNumber?: number;
  content: string;
  score: number;
}
