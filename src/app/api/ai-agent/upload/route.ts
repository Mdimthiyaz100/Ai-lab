import { NextResponse } from 'next/server';
import { checkDistributedRateLimit, getClientIp } from '@/lib/security/rate-limit';

export const maxDuration = 60;

const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB
const MAX_EXTRACTED_CHARS = 24_000;

const IMAGE_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.webp']);
const DOC_EXTENSIONS = new Set(['.pdf', '.docx', '.txt', '.csv', '.xlsx']);

function getExtension(name: string): string {
  const idx = name.lastIndexOf('.');
  return idx !== -1 ? name.slice(idx).toLowerCase() : '';
}

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const rate = await checkDistributedRateLimit(`agent-upload:${ip}`, 15, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      { success: false, error: 'Rate limit exceeded. Please try again shortly.' },
      { status: 429, headers: { 'Retry-After': String(rate.retryAfterSeconds) } }
    );
  }

  try {
    const formData = await req.formData();
    const files = formData.getAll('files').filter((f): f is File => f instanceof File);

    if (files.length === 0) {
      return NextResponse.json(
        { success: false, error: 'No files were uploaded.' },
        { status: 400 }
      );
    }

    const processed = [];

    for (const file of files) {
      const ext = getExtension(file.name);
      const isImage = IMAGE_EXTENSIONS.has(ext);
      const isDoc = DOC_EXTENSIONS.has(ext);

      if (!isImage && !isDoc) {
        return NextResponse.json(
          {
            success: false,
            error: `Unsupported file type "${file.name}". Allowed: PNG, JPG, JPEG, WEBP, PDF, DOCX, TXT, CSV, XLSX.`,
          },
          { status: 400 }
        );
      }

      if (file.size === 0 || file.size > MAX_FILE_BYTES) {
        return NextResponse.json(
          {
            success: false,
            error: `File "${file.name}" must be between 1 byte and 10 MB.`,
          },
          { status: 400 }
        );
      }

      const buffer = Buffer.from(await file.arrayBuffer());

      if (isImage) {
        const mimeType =
          file.type || (ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg');
        const dataUrl = `data:${mimeType};base64,${buffer.toString('base64')}`;
        processed.push({
          id: crypto.randomUUID(),
          name: file.name,
          kind: 'image' as const,
          mimeType,
          size: file.size,
          dataUrl,
        });
        continue;
      }

      let extractedText = '';
      if (ext === '.pdf') {
        const { PDFParse } = await import('pdf-parse');
        const parser = new PDFParse({ data: buffer });
        const parsed = await parser.getText();
        await parser.destroy();
        extractedText = (parsed.text || '').trim();
      } else if (ext === '.docx') {
        const mammoth = await import('mammoth');
        const result = await mammoth.extractRawText({ buffer });
        extractedText = (result.value || '').trim();
      } else if (ext === '.txt' || ext === '.csv') {
        extractedText = buffer.toString('utf-8').trim();
      } else if (ext === '.xlsx') {
        const ExcelJS = await import('exceljs');
        const workbook = new ExcelJS.Workbook();
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        await workbook.xlsx.load(buffer as any);
        const sheets: string[] = [];
        workbook.eachSheet((worksheet) => {
          const rows: string[] = [];
          worksheet.eachRow((row) => {
            const values = Array.isArray(row.values) ? row.values.slice(1) : [];
            const line = values
              .map((cell) => {
                if (cell === null || cell === undefined) return '';
                if (typeof cell === 'object' && 'text' in cell) {
                  return String((cell as { text: unknown }).text ?? '');
                }
                return String(cell);
              })
              .join(',');
            rows.push(line);
          });
          sheets.push(`Sheet: ${worksheet.name}\n${rows.join('\n')}`);
        });
        extractedText = sheets.join('\n\n').trim();
      }

      if (!extractedText) {
        return NextResponse.json(
          {
            success: false,
            error: `No readable text could be extracted from "${file.name}".`,
          },
          { status: 400 }
        );
      }

      processed.push({
        id: crypto.randomUUID(),
        name: file.name,
        kind: 'document' as const,
        mimeType: file.type || 'application/octet-stream',
        size: file.size,
        extractedText: extractedText.slice(0, MAX_EXTRACTED_CHARS),
      });
    }

    return NextResponse.json({ success: true, files: processed });
  } catch (err) {
    console.error('[AIAgent Upload] Error:', err);
    return NextResponse.json(
      { success: false, error: 'Failed to process uploaded file(s).' },
      { status: 500 }
    );
  }
}
