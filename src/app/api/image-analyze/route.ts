import { NextResponse } from 'next/server';
import { generateText } from 'ai';
import {
  classifyFreeLLMError,
  fetchFreeLLMModels,
  getFreeLLMChatModel,
  type FreeLLMModelInfo,
} from '@/lib/ai/freellmapi';

export const maxDuration = 60;

const MAX_PROMPT_LENGTH = 2000;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
const MAX_FALLBACK_MODELS = 4;
const ALLOWED_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
]);

function isVisionModel(model: FreeLLMModelInfo): boolean {
  const id = model.id.toLowerCase();
  if (id === 'auto' || id === 'fusion') return false;
  return (
    id.includes('gemini') ||
    id.includes('gpt-4o') ||
    id.includes('claude-') ||
    id.includes('vision') ||
    id.includes('-vl')
  );
}

function isRateLimitError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message.toLowerCase() : '';
  const status = (err as { statusCode?: number })?.statusCode;
  return (
    status === 429 ||
    msg.includes('rate-limit') ||
    msg.includes('rate limit') ||
    msg.includes('cooldown')
  );
}

function extractRetryAfterSeconds(err: unknown): number | undefined {
  const msg = err instanceof Error ? err.message : '';
  const match = msg.match(/reset\s*~?\s*(\d+)\s*s/i);
  if (match?.[1]) {
    return Number(match[1]);
  }
  return undefined;
}

export async function POST(req: Request) {
  try {
    let body: { image?: unknown; prompt?: unknown; model?: unknown };
    try {
      body = await req.json();
    } catch {
      return NextResponse.json(
        { success: false, error: 'Invalid JSON request body.' },
        { status: 400 }
      );
    }

    const { image, prompt, model } = body;

    if (typeof prompt !== 'string' || !prompt.trim()) {
      return NextResponse.json(
        {
          success: false,
          error: 'Please enter a question or prompt about the image.',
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

    if (typeof image !== 'string' || !image.startsWith('data:image/')) {
      return NextResponse.json(
        {
          success: false,
          error: 'A valid PNG, JPG, JPEG, or WEBP image is required.',
        },
        { status: 400 }
      );
    }

    const match = image.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
    if (!match) {
      return NextResponse.json(
        { success: false, error: 'Invalid base64 image data URL.' },
        { status: 400 }
      );
    }

    const [, mediaType, base64Data] = match;
    if (!ALLOWED_MIME_TYPES.has(mediaType.toLowerCase())) {
      return NextResponse.json(
        {
          success: false,
          error: 'Unsupported image format. Use PNG, JPG, JPEG, or WEBP.',
        },
        { status: 400 }
      );
    }

    const decodedBytes = Buffer.byteLength(base64Data, 'base64');
    if (decodedBytes === 0 || decodedBytes > MAX_IMAGE_BYTES) {
      return NextResponse.json(
        {
          success: false,
          error: 'Image size must be between 1 byte and 5 MB.',
        },
        { status: 400 }
      );
    }

    if (typeof model !== 'string' || !model.trim()) {
      return NextResponse.json(
        { success: false, error: 'Please select a vision-capable model.' },
        { status: 400 }
      );
    }

    const selectedModel = model.trim();
    const availableModels = await fetchFreeLLMModels();
    if (
      availableModels.length > 0 &&
      !availableModels.some((m) => m.id === selectedModel)
    ) {
      return NextResponse.json(
        {
          success: false,
          error: `Model "${selectedModel}" is not available on FreeLLMAPI.`,
        },
        { status: 400 }
      );
    }

    const fallbackCandidates = availableModels
      .filter((m) => isVisionModel(m) && m.id !== selectedModel)
      .map((m) => m.id);

    const modelsToTry = [selectedModel, ...fallbackCandidates].slice(
      0,
      MAX_FALLBACK_MODELS
    );

    let lastError: unknown = null;
    let retryAfterSeconds: number | undefined;

    for (const candidateModel of modelsToTry) {
      try {
        console.info(
          `[ImageAnalyzer] trying model=${candidateModel} mime=${mediaType} bytes=${decodedBytes}`
        );

        const result = await generateText({
          model: getFreeLLMChatModel(candidateModel),
          maxRetries: 0,
          system:
            'You are AI Lab Image Analyzer. Analyze the provided image accurately and answer the user question clearly using Markdown.',
          messages: [
            {
              role: 'user',
              content: [
                { type: 'text', text: prompt.trim() },
                {
                  type: 'image',
                  image: new URL(image),
                  mediaType,
                },
              ],
            },
          ],
          abortSignal: AbortSignal.timeout(45_000),
        });

        const text = result.text?.trim() ?? '';
        if (!text) {
          lastError = new Error(
            `Model "${candidateModel}" returned an empty response.`
          );
          continue;
        }

        return NextResponse.json({
          success: true,
          analysis: text,
          model: candidateModel,
          fallbackUsed: candidateModel !== selectedModel,
        });
      } catch (err) {
        lastError = err;
        const classified = classifyFreeLLMError(err);

        // Do not retry authentication errors
        if (classified.status === 401 || classified.status === 403) {
          return NextResponse.json(
            {
              success: false,
              error: classified.message,
              code: classified.code,
            },
            { status: classified.status }
          );
        }

        if (isRateLimitError(err)) {
          const secs = extractRetryAfterSeconds(err);
          if (secs !== undefined) {
            retryAfterSeconds =
              retryAfterSeconds === undefined
                ? secs
                : Math.min(retryAfterSeconds, secs);
          }
          console.warn(
            `[ImageAnalyzer] rate-limited on ${candidateModel}, trying next vision model...`
          );
          continue;
        }

        console.warn(
          `[ImageAnalyzer] error on ${candidateModel}: ${classified.message}`
        );
      }
    }

    if (isRateLimitError(lastError) || retryAfterSeconds !== undefined) {
      const waitMsg = retryAfterSeconds
        ? ` Please retry in ~${retryAfterSeconds}s.`
        : ' Please try again shortly.';
      return NextResponse.json(
        {
          success: false,
          error: `All checked vision models are currently rate-limited.${waitMsg}`,
          code: 'RATE_LIMIT',
          retryAfterSeconds,
        },
        { status: 429 }
      );
    }

    const classified = classifyFreeLLMError(lastError);
    return NextResponse.json(
      {
        success: false,
        error:
          classified.message ||
          'All vision models are temporarily unavailable.',
        code: classified.code,
      },
      { status: classified.status === 500 ? 503 : classified.status }
    );
  } catch (err) {
    const classified = classifyFreeLLMError(err);
    console.error(`[ImageAnalyzer] ${classified.code}:`, classified.message);
    return NextResponse.json(
      { success: false, error: classified.message, code: classified.code },
      { status: classified.status }
    );
  }
}
