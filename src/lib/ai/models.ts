export interface AIModel {
  id: string;
  name: string;
  provider: string;
}

export const DEFAULT_MODEL = 'openai/gpt-4o-mini';
export const DEFAULT_MODEL_ID = DEFAULT_MODEL;

export const AI_MODELS: AIModel[] = [
  { id: 'openai/gpt-4o-mini', name: 'GPT-4o Mini', provider: 'OpenAI' },
  { id: 'anthropic/claude-3.5-sonnet', name: 'Claude 3.5 Sonnet', provider: 'Anthropic' },
  { id: 'google/gemini-2.0-flash-001', name: 'Gemini 2.0 Flash', provider: 'Google' },
];

const ALLOWED_MODEL_IDS = new Set(AI_MODELS.map((m) => m.id));

export function isAllowedModel(modelId: unknown): modelId is string {
  return typeof modelId === 'string' && ALLOWED_MODEL_IDS.has(modelId);
}
