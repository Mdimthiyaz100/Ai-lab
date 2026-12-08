import { NextResponse } from 'next/server';
import {
  classifyFreeLLMError,
  fetchFreeLLMModels,
} from '@/lib/ai/freellmapi';

export async function GET() {
  try {
    const models = await fetchFreeLLMModels();
    return NextResponse.json({
      success: true,
      count: models.length,
      models,
    });
  } catch (err) {
    const classified = classifyFreeLLMError(err);
    console.error(`[FreeLLMAPI Models] ${classified.code}:`, classified.message);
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
