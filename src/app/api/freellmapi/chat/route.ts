import { NextResponse } from 'next/server';
import { convertToModelMessages, streamText, type UIMessage } from 'ai';
import {
  classifyFreeLLMError,
  fetchFreeLLMModels,
  getFreeLLMChatModel,
} from '@/lib/ai/freellmapi';

export const maxDuration = 60;

const MAX_MESSAGES = 50;
const REQUEST_TIMEOUT_MS = 55_000;

export async function POST(req: Request) {
  try {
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

    const availableModels = await fetchFreeLLMModels();
    const requestedModel =
      typeof model === 'string' && model.trim() ? model.trim() : undefined;
    const selectedModel = requestedModel || availableModels[0]?.id;

    if (!selectedModel) {
      return NextResponse.json(
        { error: 'No available FreeLLMAPI model found.' },
        { status: 503 }
      );
    }

    if (
      availableModels.length > 0 &&
      !availableModels.some((m) => m.id === selectedModel)
    ) {
      return NextResponse.json(
        { error: `Model "${selectedModel}" is not available on FreeLLMAPI.` },
        { status: 400 }
      );
    }

    const modelMessages = await convertToModelMessages(
      messages as UIMessage[]
    );

    const result = streamText({
      model: getFreeLLMChatModel(selectedModel),
      system:
        'You are AI Lab Assistant, a helpful and concise AI assistant.',
      messages: modelMessages,
      abortSignal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    return result.toUIMessageStreamResponse({
      onError: (error: unknown) => {
        const classified = classifyFreeLLMError(error);
        return classified.message;
      },
    });
  } catch (err) {
    const classified = classifyFreeLLMError(err);
    console.error(`[FreeLLMAPI Chat] ${classified.code}:`, classified.message);
    return NextResponse.json(
      { error: classified.message, code: classified.code },
      { status: classified.status }
    );
  }
}
