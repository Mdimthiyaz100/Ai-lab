import { NextResponse } from 'next/server';
import { deleteDocument, listDocuments } from '@/lib/rag/vector-store';
import { getOrCreateSessionUserId } from '@/lib/auth/session';

export async function GET() {
  const { userId, cookieToSet } = await getOrCreateSessionUserId();
  const documents = await listDocuments(userId);
  const totalChunks = documents.reduce(
    (sum, d) => sum + (Number.isFinite(d.totalChunks) ? d.totalChunks : 0),
    0
  );
  const completedCount = documents.filter(
    (d) => d.status === 'Completed'
  ).length;
  const processingCount = documents.filter(
    (d) => d.status !== 'Completed' && d.status !== 'Failed'
  ).length;
  const storageBytes = documents.reduce(
    (sum, d) => sum + (Number.isFinite(d.fileSize) ? d.fileSize : 0),
    0
  );

  const res = NextResponse.json({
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
  if (cookieToSet) {
    res.cookies.set(cookieToSet.name, cookieToSet.value, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: cookieToSet.maxAge,
    });
  }
  return res;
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

  const { userId } = await getOrCreateSessionUserId();
  const deleted = await deleteDocument(userId, id);
  if (!deleted) {
    return NextResponse.json(
      { success: false, error: 'Document not found.' },
      { status: 404 }
    );
  }

  return NextResponse.json({ success: true });
}
