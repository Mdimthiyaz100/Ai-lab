import { NextResponse } from 'next/server';
import { extractTextFromFile } from '@/lib/rag/document-loader';
import { cleanExtractedText } from '@/lib/rag/text-cleaner';
import { chunkText } from '@/lib/rag/text-chunker';
import { generateEmbeddings } from '@/lib/rag/embeddings';
import {
  replaceDocumentChunks,
  upsertDocument,
} from '@/lib/rag/vector-store';
import type { RagChunk, RagDocument } from '@/lib/rag/types';
import { getOrCreateSessionUserId } from '@/lib/auth/session';
import { checkDistributedRateLimit, getClientIp } from '@/lib/security/rate-limit';
import { validateFileSignature } from '@/lib/security/file-validation';

export const maxDuration = 60;

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const ALLOWED_EXTENSIONS = new Set(['.pdf', '.docx', '.txt', '.md']);

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const rate = await checkDistributedRateLimit(`rag-upload:${ip}`, 15, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      { success: false, error: 'Rate limit exceeded. Please try again shortly.' },
      { status: 429, headers: { 'Retry-After': String(rate.retryAfterSeconds) } }
    );
  }

  const { userId, cookieToSet } = await getOrCreateSessionUserId();
  let documentId = '';
  let filename = '';
  let fileSize = 0;
  let ext = '';

  try {
    const formData = await req.formData();
    const file = formData.get('file');

    if (!(file instanceof File)) {
      return NextResponse.json(
        { success: false, error: 'A document file is required.' },
        { status: 400 }
      );
    }

    filename = file.name;
    fileSize = file.size;
    ext = filename.slice(filename.lastIndexOf('.')).toLowerCase();

    if (!ALLOWED_EXTENSIONS.has(ext)) {
      return NextResponse.json(
        {
          success: false,
          error: 'Unsupported file type. Allowed: PDF, DOCX, TXT, MD.',
        },
        { status: 400 }
      );
    }

    if (fileSize === 0 || fileSize > MAX_FILE_BYTES) {
      return NextResponse.json(
        {
          success: false,
          error: 'File size must be between 1 byte and 10 MB.',
        },
        { status: 400 }
      );
    }

    documentId = crypto.randomUUID();
    const now = new Date().toISOString();

    const doc: RagDocument = {
      id: documentId,
      userId,
      filename,
      fileType: ext.replace('.', '').toUpperCase(),
      fileSize,
      status: 'Extracting Text',
      totalChunks: 0,
      createdAt: now,
      updatedAt: now,
    };
    await upsertDocument(doc);

    const buffer = Buffer.from(await file.arrayBuffer());
    if (!validateFileSignature(buffer, ext)) {
      doc.status = 'Failed';
      doc.errorMessage = 'File signature does not match the declared file type.';
      doc.updatedAt = new Date().toISOString();
      await upsertDocument(doc);
      return NextResponse.json(
        { success: false, error: doc.errorMessage },
        { status: 400 }
      );
    }
    const rawText = await extractTextFromFile(buffer, filename);
    const cleaned = cleanExtractedText(rawText);

    if (!cleaned) {
      doc.status = 'Failed';
      doc.errorMessage = 'No readable text could be extracted.';
      doc.updatedAt = new Date().toISOString();
      await upsertDocument(doc);
      return NextResponse.json(
        { success: false, error: doc.errorMessage },
        { status: 400 }
      );
    }

    doc.status = 'Chunking';
    doc.updatedAt = new Date().toISOString();
    await upsertDocument(doc);

    const textChunks = chunkText(cleaned);

    doc.status = 'Generating Embeddings';
    doc.updatedAt = new Date().toISOString();
    await upsertDocument(doc);

    const embeddings = await generateEmbeddings(
      textChunks.map((c) => c.content)
    );

    const ragChunks: RagChunk[] = textChunks.map((c, idx) => ({
      id: `${documentId}_chunk_${c.chunkIndex}`,
      userId,
      documentId,
      filename,
      chunkIndex: c.chunkIndex,
      pageNumber: c.pageNumber,
      content: c.content,
      embedding: embeddings[idx] ?? [],
    }));

    await replaceDocumentChunks(userId, documentId, ragChunks);

    doc.status = 'Completed';
    doc.totalChunks = ragChunks.length;
    doc.updatedAt = new Date().toISOString();
    await upsertDocument(doc);

    const res = NextResponse.json({ success: true, document: doc });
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
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : 'Failed to process document.';
    if (documentId) {
      upsertDocument({
        id: documentId,
        userId,
        filename: filename || 'unknown',
        fileType: ext.replace('.', '').toUpperCase() || 'FILE',
        fileSize,
        status: 'Failed',
        totalChunks: 0,
        errorMessage: msg,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
    }
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}
