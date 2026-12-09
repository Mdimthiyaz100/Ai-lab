const EMBEDDING_MODEL = '@cf/baai/bge-base-en-v1.5';
const TIMEOUT_MS = 30_000;

export async function generateEmbeddings(texts: string[]): Promise<number[][]> {
  if (texts.length === 0) return [];

  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
  const apiToken = process.env.CLOUDFLARE_API_TOKEN?.trim();

  if (!accountId || !apiToken) {
    throw new Error(
      'CLOUDFLARE_ACCOUNT_ID or CLOUDFLARE_API_TOKEN is missing in .env.local.'
    );
  }

  const endpoint = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/ai/run/${EMBEDDING_MODEL}`;

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ text: texts }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });

  const payload = (await response.json().catch(() => null)) as {
    success?: boolean;
    result?: { data?: number[][] };
    errors?: Array<{ message?: string }>;
  } | null;

  if (!response.ok || !payload?.success || !Array.isArray(payload.result?.data)) {
    const msg =
      payload?.errors?.[0]?.message ||
      `Cloudflare embedding failed (HTTP ${response.status}).`;
    throw new Error(msg);
  }

  const vectors = payload.result.data;
  for (const v of vectors) {
    if (
      !Array.isArray(v) ||
      v.length !== 768 ||
      v.some((n) => typeof n !== 'number' || !Number.isFinite(n))
    ) {
      throw new Error(
        `Invalid embedding vector: expected 768 finite numbers, got ${Array.isArray(v) ? v.length : 'invalid'}.`
      );
    }
  }

  return vectors;
}
