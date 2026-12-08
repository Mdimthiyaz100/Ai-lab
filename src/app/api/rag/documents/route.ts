import { NextResponse } from 'next/server';
import { deleteDocument, listDocuments } from '@/lib/rag/vector-store';

const DEFAULT_USER_ID = 'default-user';

export async function GET() {
  const documents = listDocuments(DEFAULT_USER_ID);
  const totalChunks = documents.reduce((sum, d) => sum + d.totalChunks, 0);
  const completedCount = documents.filter(
    (d) => d.status === 'Completed'
  ).length;
  const processingCount = documents.filter(
    (d) => d.status !== 'Completed' && d.status !== 'Failed'
  ).length;
  const storageBytes = documents.reduce((sum, d) => sum + d.fileSize, 0);

  return NextResponse.json({
    success: true,
    documents,
    stats: {
      totalDocuments: documents.length,
      totalChunks,
      completedCount,
      processingCount,
      storageBytes,
    },
  });
}

export async function DELETE(req: Request) {
  const { searchParams } = new URL(req.url);
  const id = searchParams.get('id')?.trim();
  if (!id) {
    return NextResponse.json(
      { success: false, error: 'Document ID is required.' },
      { status: 400 }
    );
  }

  const deleted = deleteDocument(DEFAULT_USER_ID, id);
  if (!deleted) {
    return NextResponse.json(
      { success: false, error: 'Document not found.' },
      { status: 404 }
    );
  }

  return NextResponse.json({ success: true });
}
