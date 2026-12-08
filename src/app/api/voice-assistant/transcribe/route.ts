import { NextResponse } from 'next/server';
import { getFreeLLMConfig } from '@/lib/ai/freellmapi';

export const maxDuration = 60;

const MAX_AUDIO_BYTES = 25 * 1024 * 1024; // 25 MB
const ALLOWED_AUDIO_EXTENSIONS = new Set([
  '.mp3',
  '.wav',
  '.m4a',
  '.webm',
  '.ogg',
]);

function isSupportedAudioFile(file: File): boolean {
  const name = file.name.toLowerCase();
  const hasAllowedExt = Array.from(ALLOWED_AUDIO_EXTENSIONS).some((ext) =>
    name.endsWith(ext)
  );
  const mime = file.type.toLowerCase();
  return hasAllowedExt || mime.startsWith('audio/') || mime === 'video/webm';
}

export async function POST(req: Request) {
  try {
    const { baseURL, apiKey } = getFreeLLMConfig();

    const formData = await req.formData();
    const file = formData.get('file');
    const language = formData.get('language');

    if (!(file instanceof File)) {
      return NextResponse.json(
        { success: false, error: 'An audio file is required.' },
        { status: 400 }
      );
    }

    if (!isSupportedAudioFile(file)) {
      return NextResponse.json(
        {
          success: false,
          error:
            'Unsupported audio format. Please upload MP3, WAV, M4A, WebM, or OGG.',
        },
        { status: 400 }
      );
    }

    if (file.size === 0 || file.size > MAX_AUDIO_BYTES) {
      return NextResponse.json(
        {
          success: false,
          error: 'Audio file size must be between 1 byte and 25 MB.',
        },
        { status: 400 }
      );
    }

    const upstreamForm = new FormData();
    upstreamForm.append('file', file, file.name);
    upstreamForm.append('model', 'auto');
    if (typeof language === 'string' && language.trim()) {
      upstreamForm.append('language', language.split('-')[0]);
    }

    const response = await fetch(`${baseURL}/audio/transcriptions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
      body: upstreamForm,
      signal: AbortSignal.timeout(55_000),
    });

    const payload = (await response.json().catch(() => null)) as {
      text?: string;
      error?: { message?: string };
    } | null;

    if (!response.ok) {
      const msg =
        payload?.error?.message ||
        `FreeLLMAPI transcription failed (HTTP ${response.status}).`;
      return NextResponse.json(
        { success: false, error: msg },
        { status: response.status >= 500 ? 502 : response.status }
      );
    }

    const text = payload?.text?.trim() ?? '';
    if (!text) {
      return NextResponse.json(
        {
          success: false,
          error: 'No speech could be transcribed from this audio file.',
        },
        { status: 422 }
      );
    }

    return NextResponse.json({
      success: true,
      text,
    });
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : 'Unexpected transcription error.';
    const status = msg.includes('TimeoutError') ? 504 : 500;
    return NextResponse.json({ success: false, error: msg }, { status });
  }
}
