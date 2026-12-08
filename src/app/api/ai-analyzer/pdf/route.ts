import { NextResponse } from 'next/server';
import { generateText } from 'ai';
import {
  classifyFreeLLMError,
  getFreeLLMChatModel,
} from '@/lib/ai/freellmapi';

export const maxDuration = 60;

const MAX_PDF_BYTES = 10 * 1024 * 1024; // 10 MB
const MAX_PROMPT_LENGTH = 2000;
const MAX_CONTEXT_CHARS = 24_000;

export async function POST(req: Request) {
  try {
    let body: { pdf?: unknown; prompt?: unknown; model?: unknown };
    try {
      body = await req.json();
    } catch {
      return NextResponse.json(
        { success: false, error: 'Invalid JSON request body.' },
        { status: 400 }
      );
    }

    const { pdf, prompt, model } = body;

    if (typeof prompt !== 'string' || !prompt.trim()) {
      return NextResponse.json(
        {
          success: false,
          error: 'Please enter a question or instruction for the PDF.',
        },
        { status: 400 }
      );
    }

    if (prompt.trim().length > MAX_PROMPT_LENGTH) {
      return NextResponse.json(
        {
          success: false,
          error: `Prompt is too long. Maximum length is ${MAX_PROMPT_LENGTH} characters.`,
        },
        { status: 400 }
      );
    }

    if (
      typeof pdf !== 'string' ||
      !pdf.startsWith('data:application/pdf;base64,')
    ) {
      return NextResponse.json(
        { success: false, error: 'A valid PDF document is required.' },
        { status: 400 }
      );
    }

    const base64Data = pdf.slice('data:application/pdf;base64,'.length);
    const buffer = Buffer.from(base64Data, 'base64');

    if (buffer.byteLength === 0 || buffer.byteLength > MAX_PDF_BYTES) {
      return NextResponse.json(
        { success: false, error: 'PDF size must be between 1 byte and 10 MB.' },
        { status: 400 }
      );
    }

    // Extract text from PDF server-side
    let extractedText = '';
    try {
      const { PDFParse } = await import('pdf-parse');
      const parser = new PDFParse({ data: buffer });
      const parsed = await parser.getText();
      await parser.destroy();
      extractedText = (parsed.text || '').trim();
    } catch (pdfErr) {
      const msg = pdfErr instanceof Error ? pdfErr.message.toLowerCase() : '';
      if (msg.includes('password') || msg.includes('encrypted')) {
        return NextResponse.json(
          {
            success: false,
            error:
              'This PDF is password-protected. Please upload an unlocked PDF.',
          },
          { status: 400 }
        );
      }
      console.error('[PDFAnalyzer] PDF parse error:', pdfErr);
      return NextResponse.json(
        {
          success: false,
          error: 'Failed to read PDF file. It may be corrupted or unsupported.',
        },
        { status: 400 }
      );
    }
    if (!extractedText) {
      return NextResponse.json(
        {
          success: false,
          error:
            'No readable text could be extracted from this PDF. It may be scanned or image-only.',
        },
        { status: 400 }
      );
    }

    const context = extractedText.slice(0, MAX_CONTEXT_CHARS);
    const selectedModel =
      typeof model === 'string' && model.trim() ? model.trim() : 'auto';

    const result = await generateText({
      model: getFreeLLMChatModel(selectedModel),
      maxRetries: 1,
      system:
        'You are AI Lab Document Analyzer. Answer the user request based strictly on the provided PDF text. Format your response cleanly using Markdown.',
      prompt: `PDF Content:\n"""\n${context}\n"""\n\nUser Request: ${prompt.trim()}`,
      abortSignal: AbortSignal.timeout(50_000),
    });

    const text = result.text?.trim() ?? '';
    if (!text) {
      return NextResponse.json(
        {
          success: false,
          error: 'The model returned an empty response for this PDF.',
        },
        { status: 502 }
      );
    }

    return NextResponse.json({
      success: true,
      analysis: text,
      model: selectedModel,
      extractedChars: extractedText.length,
    });
  } catch (err) {
    const classified = classifyFreeLLMError(err);
    console.error(`[PDFAnalyzer] ${classified.code}:`, classified.message);
    return NextResponse.json(
      { success: false, error: classified.message, code: classified.code },
      { status: classified.status }
    );
  }
}
