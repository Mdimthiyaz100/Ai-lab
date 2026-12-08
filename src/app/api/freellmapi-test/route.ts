import { NextResponse } from 'next/server';
import { generateText } from 'ai';
import {
  classifyFreeLLMError,
  fetchFreeLLMModels,
  getFreeLLMChatModel,
} from '@/lib/ai/freellmapi';

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const requestedModel = searchParams.get('model')?.trim();
    const prompt =
      searchParams.get('prompt')?.trim() ||
      'Reply with a short greeting confirming FreeLLMAPI is connected.';

    const availableModels = await fetchFreeLLMModels();
    if (availableModels.length === 0 && !requestedModel) {
      return NextResponse.json(
        {
          success: false,
          error: 'No models discovered from FreeLLMAPI /models.',
          code: 'NO_MODELS_AVAILABLE',
        },
        { status: 503 }
      );
    }

    const modelId = requestedModel || availableModels[0].id;
    const isAvailable =
      availableModels.length === 0 ||
      availableModels.some((m) => m.id === modelId);

    if (!isAvailable) {
      return NextResponse.json(
        {
          success: false,
          error: `Model "${modelId}" is not in FreeLLMAPI's available models list.`,
          code: 'UNAVAILABLE_MODEL',
          availableModels: availableModels.map((m) => m.id),
        },
        { status: 400 }
      );
    }

    const result = await generateText({
      model: getFreeLLMChatModel(modelId),
      prompt,
      abortSignal: AbortSignal.timeout(30_000),
    });

    return NextResponse.json({
      success: true,
      model: modelId,
      text: result.text,
      usage: result.usage,
      availableModels: availableModels.map((m) => m.id),
    });
  } catch (err) {
    const classified = classifyFreeLLMError(err);
    console.error(`[FreeLLMAPI Test] ${classified.code}:`, classified.message);
    return NextResponse.json(
      {
        success: false,
        error: classified.message,
        code: classified.code,
      },
      { status: classified.status }
    );
  }
}
