import { createOpenRouter } from '@openrouter/ai-sdk-provider';
import { DEFAULT_MODEL_ID, isAllowedModel } from './models';

export function getOpenRouterClient() {
  const apiKey = process.env.OPENROUTER_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('OPENROUTER_API_KEY_MISSING');
  }
  return createOpenRouter({ apiKey });
}

export function getLanguageModel(modelId?: string) {
  const resolvedId =
    modelId && isAllowedModel(modelId) ? modelId : DEFAULT_MODEL_ID;
  const openrouter = getOpenRouterClient();
  return openrouter(resolvedId);
}
