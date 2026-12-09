import { NextResponse } from 'next/server';
import {
  generateImagesWithFallback,
  ImageProviderError,
} from '@/lib/ai/image-provider-manager';
import { checkDistributedRateLimit, getClientIp } from '@/lib/security/rate-limit';

export const maxDuration = 60;

const MAX_PROMPT_LENGTH = 1000;
const ALLOWED_ASPECT_RATIOS = new Set(['1:1', '16:9', '9:16', '4:3', '3:4']);

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const rate = await checkDistributedRateLimit(`image-gen:${ip}`, 10, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      { success: false, error: 'Rate limit exceeded. Please try again shortly.' },
      { status: 429, headers: { 'Retry-After': String(rate.retryAfterSeconds) } }
    );
  }

  try {
    let body: {
      prompt?: unknown;
      aspectRatio?: unknown;
      count?: unknown;
    };
    try {
      body = await req.json();
    } catch {
      return NextResponse.json(
        { success: false, error: 'Invalid JSON request body.' },
        { status: 400 }
      );
    }

    const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
    if (!prompt) {
      return NextResponse.json(
        { success: false, error: 'Prompt is required and cannot be empty.' },
        { status: 400 }
      );
    }
    if (prompt.length > MAX_PROMPT_LENGTH) {
      return NextResponse.json(
        {
          success: false,
          error: `Prompt exceeds maximum length of ${MAX_PROMPT_LENGTH} characters.`,
        },
        { status: 400 }
      );
    }

    const aspectRatio =
      typeof body.aspectRatio === 'string' &&
      ALLOWED_ASPECT_RATIOS.has(body.aspectRatio)
        ? body.aspectRatio
        : '1:1';

    const count =
      typeof body.count === 'number' &&
      Number.isInteger(body.count) &&
      body.count >= 1 &&
      body.count <= 4
        ? body.count
        : 1;

    const result = await generateImagesWithFallback({
      prompt,
      aspectRatio,
      count,
    });

    return NextResponse.json({
      success: true,
      images: result.images,
      provider: result.provider,
      fallbackUsed: result.fallbackUsed,
    });
  } catch (err) {
    if (err instanceof ImageProviderError) {
      return NextResponse.json(
        { success: false, error: err.message, code: err.code },
        { status: err.status >= 500 ? 502 : err.status }
      );
    }
    const msg =
      err instanceof Error ? err.message : 'Unexpected image generation error.';
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}
