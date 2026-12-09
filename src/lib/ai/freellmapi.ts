import { createOpenAI } from '@ai-sdk/openai';
import net from 'node:net';

export interface FreeLLMModelInfo {
  id: string;
  object?: string;
  owned_by?: string;
  available?: boolean;
  unavailable_reason?: string;
  execution_status?: string;
}

function isPrivateOrLocalHostname(hostname: string): boolean {
  const clean = hostname.replace(/^\[|\]$/g, '').toLowerCase();
  if (
    clean === 'localhost' ||
    clean.endsWith('.localhost') ||
    clean.endsWith('.local') ||
    clean.endsWith('.internal')
  ) {
    return true;
  }

  if (net.isIPv4(clean)) {
    const [a, b] = clean.split('.').map(Number);
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
  }

  if (net.isIPv6(clean)) {
    if (clean === '::1' || clean === '::') return true;
    if (clean.startsWith('fc') || clean.startsWith('fd') || clean.startsWith('fe80:')) {
      return true;
    }
  }

  return false;
}

export function getFreeLLMConfig() {
  const baseURL = process.env.FREELLMAPI_BASE_URL?.trim();
  const apiKey = process.env.FREELLMAPI_API_KEY?.trim();

  if (!baseURL || !apiKey) {
    throw new Error(
      'FREELLMAPI_BASE_URL or FREELLMAPI_API_KEY is not configured.'
    );
  }

  let parsed: URL;
  try {
    parsed = new URL(baseURL);
  } catch {
    throw new Error('FREELLMAPI_BASE_URL is not a valid URL.');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('FREELLMAPI_BASE_URL must use http or https protocol.');
  }

  if (
    process.env.NODE_ENV === 'production' &&
    isPrivateOrLocalHostname(parsed.hostname)
  ) {
    throw new Error(
      'FREELLMAPI_BASE_URL cannot point to localhost or a private/internal network in production.'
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
