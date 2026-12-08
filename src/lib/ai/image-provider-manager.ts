import { getFreeLLMConfig } from './freellmapi';

export interface GeneratedImagePayload {
  image: string;
  mimeType: string;
  prompt: string;
  provider: string;
  model: string;
  aspectRatio: string;
}

export class ImageProviderError extends Error {
  status: number;
  code: string;

  constructor(message: string, status = 500, code = 'IMAGE_PROVIDER_ERROR') {
    super(message);
    this.name = 'ImageProviderError';
    this.status = status;
    this.code = code;
  }
}

const CLOUDFLARE_MODEL = '@cf/black-forest-labs/flux-1-schnell';
const REQUEST_TIMEOUT_MS = 55_000;

const ASPECT_RATIO_SIZES: Record<string, string> = {
  '1:1': '1024x1024',
  '16:9': '1792x1024',
  '9:16': '1024x1792',
  '4:3': '1024x768',
  '3:4': '768x1024',
};

function isRetryableStatus(status: number): boolean {
  return status === 500 || status === 502 || status === 503;
}

async function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function callCloudflareSingle(
  prompt: string,
  aspectRatio: string
): Promise<GeneratedImagePayload> {
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
  const apiToken = process.env.CLOUDFLARE_API_TOKEN?.trim();

  if (!accountId || !apiToken) {
    throw new ImageProviderError(
      'Cloudflare credentials are not configured.',
      500,
      'MISSING_CLOUDFLARE_CONFIG'
    );
  }

  const endpoint = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/ai/run/${CLOUDFLARE_MODEL}`;

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ prompt }),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  const contentType = response.headers.get('content-type') || '';

  if (!response.ok) {
    let msg = `Cloudflare HTTP ${response.status}`;
    try {
      const errJson = (await response.json()) as {
        errors?: Array<{ message?: string }>;
      };
      if (errJson?.errors?.[0]?.message) msg = errJson.errors[0].message;
    } catch {
      // ignore
    }
    throw new ImageProviderError(msg, response.status, 'CLOUDFLARE_ERROR');
  }

  if (contentType.startsWith('image/')) {
    const buf = await response.arrayBuffer();
    if (buf.byteLength === 0) {
      throw new ImageProviderError(
        'Cloudflare returned empty image data.',
        502,
        'EMPTY_IMAGE'
      );
    }
    const mimeType = contentType.split(';')[0].trim();
    return {
      image: `data:${mimeType};base64,${Buffer.from(buf).toString('base64')}`,
      mimeType,
      prompt,
      provider: 'Cloudflare Workers AI',
      model: CLOUDFLARE_MODEL,
      aspectRatio,
    };
  }

  if (contentType.includes('application/json')) {
    const json = (await response.json()) as { result?: { image?: string } };
    const b64 = json?.result?.image;
    if (typeof b64 === 'string' && b64.length > 0) {
      return {
        image: `data:image/png;base64,${b64}`,
        mimeType: 'image/png',
        prompt,
        provider: 'Cloudflare Workers AI',
        model: CLOUDFLARE_MODEL,
        aspectRatio,
      };
    }
  }

  throw new ImageProviderError(
    'Invalid image response from Cloudflare Workers AI.',
    502,
    'INVALID_IMAGE_RESPONSE'
  );
}

async function generateWithCloudflare(
  prompt: string,
  aspectRatio: string,
  count: number
): Promise<GeneratedImagePayload[]> {
  return Promise.all(
    Array.from({ length: count }, () =>
      callCloudflareSingle(prompt, aspectRatio)
    )
  );
}

async function generateWithFreeLLMAPI(
  prompt: string,
  aspectRatio: string,
  count: number
): Promise<GeneratedImagePayload[]> {
  const { baseURL, apiKey } = getFreeLLMConfig();
  const size = ASPECT_RATIO_SIZES[aspectRatio] ?? '1024x1024';

  const response = await fetch(`${baseURL}/images/generations`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ model: 'auto', prompt, n: count, size }),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  const payload = (await response.json().catch(() => null)) as {
    data?: Array<{ url?: string; b64_json?: string }>;
    provider?: string;
    model?: string;
    error?: { message?: string };
  } | null;

  if (!response.ok) {
    throw new ImageProviderError(
      payload?.error?.message || `FreeLLMAPI HTTP ${response.status}`,
      response.status,
      'FREELMAPI_ERROR'
    );
  }

  const items = payload?.data ?? [];
  const results: GeneratedImagePayload[] = [];
  for (const item of items) {
    if (item.url) {
      results.push({
        image: item.url,
        mimeType: 'image/png',
        prompt,
        provider: `FreeLLMAPI (${payload?.provider || 'pollinations'})`,
        model: payload?.model || 'auto',
        aspectRatio,
      });
    } else if (item.b64_json) {
      results.push({
        image: `data:image/png;base64,${item.b64_json}`,
        mimeType: 'image/png',
        prompt,
        provider: `FreeLLMAPI (${payload?.provider || 'pollinations'})`,
        model: payload?.model || 'auto',
        aspectRatio,
      });
    }
  }

  if (results.length === 0) {
    throw new ImageProviderError(
      'FreeLLMAPI returned empty image data.',
      502,
      'EMPTY_IMAGE'
    );
  }

  return results;
}

async function tryWithBackoff<T>(
  fn: () => Promise<T>,
  providerName: string
): Promise<T> {
  const maxAttempts = 2;
  let lastErr: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      const status =
        err instanceof ImageProviderError ? err.status : 500;
      console.warn(
        `[ImageManager] ${providerName} attempt ${attempt} failed (${status}):`,
        err instanceof Error ? err.message : err
      );

      if (!isRetryableStatus(status) || attempt === maxAttempts) {
        throw err;
      }
      await sleep(500 * attempt);
    }
  }

  throw lastErr;
}

export async function generateImagesWithFallback(params: {
  prompt: string;
  aspectRatio: string;
  count: number;
}): Promise<{
  images: GeneratedImagePayload[];
  provider: string;
  fallbackUsed: boolean;
}> {
  const providers: Array<{
    name: string;
    run: () => Promise<GeneratedImagePayload[]>;
  }> = [
    {
      name: 'Cloudflare Workers AI',
      run: () =>
        generateWithCloudflare(
          params.prompt,
          params.aspectRatio,
          params.count
        ),
    },
    {
      name: 'FreeLLMAPI (Pollinations)',
      run: () =>
        generateWithFreeLLMAPI(
          params.prompt,
          params.aspectRatio,
          params.count
        ),
    },
  ];

  const providerErrors: string[] = [];

  for (let i = 0; i < providers.length; i++) {
    const provider = providers[i];
    try {
      const images = await tryWithBackoff(provider.run, provider.name);
      return {
        images,
        provider: images[0]?.provider ?? provider.name,
        fallbackUsed: i > 0,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unknown error';
      providerErrors.push(`${provider.name}: ${msg}`);
    }
  }

  throw new ImageProviderError(
    `All image providers failed — ${providerErrors.join(' | ')}`,
    502,
    'ALL_PROVIDERS_FAILED'
  );
}
