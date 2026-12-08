import { convertToModelMessages, type UIMessage } from 'ai';
import { NextResponse } from 'next/server';

import {
  classifyFreeLLMError,
  fetchFreeLLMModels,
} from '@/lib/ai/freellmapi';

import { createAIAgent } from '@/lib/ai/agent';

export const maxDuration = 60;

const MAX_MESSAGES = 50;

export async function POST(req: Request) {
  try {
    const body = await req.json();

    const { messages, model } = body;

    // Validate messages
    if (!Array.isArray(messages) || messages.length === 0) {
      return NextResponse.json(
        { error: 'Messages are required.' },
        { status: 400 }
      );
    }

    if (messages.length > MAX_MESSAGES) {
      return NextResponse.json(
        { error: 'Maximum 50 messages allowed.' },
        { status: 400 }
      );
    }

    // Discover available models
    const availableModels = await fetchFreeLLMModels();

    const selectedModel =
      typeof model === 'string' && model.trim()
        ? model.trim()
        : availableModels[0]?.id;

    if (!selectedModel) {
      return NextResponse.json(
        { error: 'No FreeLLMAPI model available.' },
        { status: 503 }
      );
    }

    if (!availableModels.some((m) => m.id === selectedModel)) {
      return NextResponse.json(
        { error: 'Selected model is unavailable.' },
        { status: 400 }
      );
    }

    // Convert UI messages into model messages
    const modelMessages = await convertToModelMessages(
      messages as UIMessage[]
    );

    // Create agent
    const agent = createAIAgent(selectedModel);

    // Execute agent
    const result = await agent.stream({
      messages: modelMessages,
      abortSignal: AbortSignal.timeout(55_000),
    });

    // Stream response to frontend
    return result.toUIMessageStreamResponse({
      onError: (error: unknown) => {
        return classifyFreeLLMError(error).message;
      },
    });

  } catch (error) {
    const classified = classifyFreeLLMError(error);

    console.error(
      `[AI Agent] ${classified.code}:`,
      classified.message
    );

    return NextResponse.json(
      {
        error: classified.message,
        code: classified.code,
      },
      { status: classified.status }
    );
  }
}