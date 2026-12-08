import { createOpenAI } from '@ai-sdk/openai';

export interface FreeLLMModelInfo {
  id: string;
  object?: string;
  owned_by?: string;
  available?: boolean;
  unavailable_reason?: string;
  execution_status?: string;
}

export function getFreeLLMConfig() {
  const baseURL = process.env.FREELLMAPI_BASE_URL?.trim();
  const apiKey = process.env.FREELLMAPI_API_KEY?.trim();

  if (!baseURL || !apiKey) {
    throw new Error(
      'FREELLMAPI_BASE_URL or FREELLMAPI_API_KEY is not configured.'
    );
  }

  return { baseURL: baseURL.replace(/\/+$/, ''), apiKey };
}

export function getFreeLLMClient() {
  const { baseURL, apiKey } = getFreeLLMConfig();
  return createOpenAI({
    baseURL,
    apiKey,
  });
}

export function getFreeLLMChatModel(modelId: string) {
  const client = getFreeLLMClient();
  // Use Chat Completions API explicitly for OpenAI-compatible FreeLLMAPI
  return client.chat(modelId);
}

export async function fetchFreeLLMModels(): Promise<FreeLLMModelInfo[]> {
  const { baseURL, apiKey } = getFreeLLMConfig();
  const response = await fetch(`${baseURL}/models`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${apiKey}`,
    },
    signal: AbortSignal.timeout(10_000),
  });

  if (!response.ok) {
    throw new Error(`FreeLLMAPI /models returned HTTP ${response.status}`);
  }

  const payload = (await response.json()) as {
    data?: FreeLLMModelInfo[];
    models?: FreeLLMModelInfo[];
  };

  const list = payload.data ?? payload.models;
  if (!Array.isArray(list)) {
    return [];
  }
  return list.filter(
    (m) => typeof m?.id === 'string' && m.id.length > 0 && m.available !== false
  );
}

export function classifyFreeLLMError(err: unknown): {
  status: number;
  code: string;
  message: string;
} {
  const rawMessage = err instanceof Error ? err.message : 'Unknown error';
  const statusCode =
    typeof (err as { statusCode?: number })?.statusCode === 'number'
      ? (err as { statusCode: number }).statusCode
      : 500;

  if (rawMessage.includes('FREELLMAPI_BASE_URL')) {
    return {
      status: 500,
      code: 'MISSING_CONFIG',
      message: rawMessage,
    };
  }
  if (
    rawMessage.includes('ECONNREFUSED') ||
    rawMessage.includes('fetch failed')
  ) {
    return {
      status: 503,
      code: 'FREELMAPI_UNREACHABLE',
      message:
        'Could not connect to FreeLLMAPI. Ensure the FreeLLMAPI server is running.',
    };
  }
  if (statusCode === 401 || statusCode === 403) {
    return {
      status: statusCode,
      code: 'AUTH_ERROR',
      message: 'FreeLLMAPI authentication failed. Check FREELLMAPI_API_KEY.',
    };
  }
  if (statusCode === 429) {
    return {
      status: 429,
      code: 'RATE_LIMIT',
      message: 'FreeLLMAPI rate limit exceeded. Please try again shortly.',
    };
  }
  if (statusCode === 503) {
    return {
      status: 503,
      code: 'SERVICE_UNAVAILABLE',
      message: 'FreeLLMAPI provider is temporarily unavailable.',
    };
  }
  return {
    status: statusCode >= 400 && statusCode < 600 ? statusCode : 500,
    code: 'PROVIDER_ERROR',
    message: rawMessage,
  };
}
