import { NextResponse } from 'next/server';
import { convertToModelMessages, streamText, type UIMessage } from 'ai';
import { DEFAULT_MODEL_ID, isAllowedModel } from '@/lib/ai/models';
import { getLanguageModel } from '@/lib/ai/provider';

export const maxDuration = 60;

const MAX_MESSAGES = 50;
const REQUEST_TIMEOUT_MS = 55_000;

export async function POST(req: Request) {
  try {
    if (!process.env.OPENROUTER_API_KEY?.trim()) {
      return NextResponse.json(
        { error: 'Server configuration error: OpenRouter API key is missing.' },
        { status: 500 }
      );
    }

    let body: { messages?: unknown; model?: unknown };
    try {
      body = await req.json();
    } catch {
      return NextResponse.json(
        { error: 'Invalid JSON request body.' },
        { status: 400 }
      );
    }

    const { messages, model } = body;

    if (!Array.isArray(messages) || messages.length === 0) {
      return NextResponse.json(
        { error: 'Messages array is required and cannot be empty.' },
        { status: 400 }
      );
    }

    if (messages.length > MAX_MESSAGES) {
      return NextResponse.json(
        { error: `Too many messages. Maximum allowed is ${MAX_MESSAGES}.` },
        { status: 400 }
      );
    }

    const selectedModel = model ?? DEFAULT_MODEL_ID;
    if (!isAllowedModel(selectedModel)) {
      return NextResponse.json(
        { error: 'Requested model is not allowed.' },
        { status: 400 }
      );
    }

    const modelMessages = await convertToModelMessages(
      messages as UIMessage[]
    );

    const result = streamText({
      model: getLanguageModel(selectedModel),
      system:
        'You are AI Lab Assistant, a helpful, concise, and accurate AI assistant. Format responses cleanly using Markdown when appropriate.',
      messages: modelMessages,
      abortSignal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    return result.toUIMessageStreamResponse({
      onError: (error: unknown) => {
        if (error instanceof Error) {
          return error.message;
        }
        return 'Failed to stream AI response.';
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown error';

    if (message === 'OPENROUTER_API_KEY_MISSING') {
      return NextResponse.json(
        { error: 'Server configuration error: OpenRouter API key is missing.' },
        { status: 500 }
      );
    }

    const status =
      typeof (err as { statusCode?: number })?.statusCode === 'number'
        ? (err as { statusCode: number }).statusCode
        : 500;

    if (status === 401 || status === 403) {
      return NextResponse.json(
        { error: 'Invalid or unauthorized OpenRouter API key.' },
        { status: 401 }
      );
    }

    if (status === 429) {
      return NextResponse.json(
        { error: 'Rate limit exceeded. Please wait a moment and try again.' },
        { status: 429 }
      );
    }

    return NextResponse.json(
      { error: 'Failed to generate AI response. Please try again.' },
      { status: 502 }
    );
  }
}
