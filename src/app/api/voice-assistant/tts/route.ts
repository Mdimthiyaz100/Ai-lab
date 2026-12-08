import { NextResponse } from 'next/server';
import { getFreeLLMConfig } from '@/lib/ai/freellmapi';

export const maxDuration = 60;

const MAX_TTS_LENGTH = 2000;

export async function POST(req: Request) {
  try {
    const { baseURL, apiKey } = getFreeLLMConfig();

    let body: {
      text?: unknown;
      voice?: unknown;
      speed?: unknown;
    };
    try {
      body = await req.json();
    } catch {
      return NextResponse.json(
        { success: false, error: 'Invalid JSON request body.' },
        { status: 400 }
      );
    }

    const text = typeof body.text === 'string' ? body.text.trim() : '';
    if (!text) {
      return NextResponse.json(
        { success: false, error: 'Please enter text to convert to speech.' },
        { status: 400 }
      );
    }
    if (text.length > MAX_TTS_LENGTH) {
      return NextResponse.json(
        {
          success: false,
          error: `Text is too long. Maximum length is ${MAX_TTS_LENGTH} characters.`,
        },
        { status: 400 }
      );
    }

    const voice =
      typeof body.voice === 'string' && body.voice.trim()
        ? body.voice.trim()
        : 'alloy';
    const speed =
      typeof body.speed === 'number' && body.speed >= 0.5 && body.speed <= 2.0
        ? body.speed
        : 1.0;

    const response = await fetch(`${baseURL}/audio/speech`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'auto',
        input: text,
        voice,
        speed,
      }),
      signal: AbortSignal.timeout(55_000),
    });

    if (!response.ok) {
      const errJson = (await response.json().catch(() => null)) as {
        error?: { message?: string };
      } | null;
      const msg =
        errJson?.error?.message ||
        `FreeLLMAPI TTS failed (HTTP ${response.status}).`;
      return NextResponse.json(
        { success: false, error: msg },
        { status: response.status >= 500 ? 502 : response.status }
      );
    }

    const contentType = response.headers.get('content-type') || 'audio/mpeg';
    const buffer = await response.arrayBuffer();
    if (buffer.byteLength === 0) {
      return NextResponse.json(
        { success: false, error: 'Empty audio returned by FreeLLMAPI.' },
        { status: 502 }
      );
    }

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'no-store',
      },
    });
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : 'Unexpected TTS generation error.';
    const status = msg.includes('TimeoutError') ? 504 : 500;
    return NextResponse.json({ success: false, error: msg }, { status });
  }
}
