import crypto from 'node:crypto';

const SESSION_COOKIE_NAME = 'ai_lab_session';
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30; // 30 days
const revokedTokens = new Set<string>();

export function revokeSessionToken(token: string): void {
  revokedTokens.add(token);
}

export function isSessionRevoked(token: string): boolean {
  return revokedTokens.has(token);
}

export function rotateSessionToken(oldToken: string): string | null {
  const userId = verifySessionToken(oldToken);
  if (!userId) return null;
  revokeSessionToken(oldToken);
  return signSessionToken(userId);
}

function getSessionSecret(): string {
  const secret = process.env.SESSION_SECRET?.trim();
  if (secret) return secret;

  if (process.env.NODE_ENV === 'production') {
    throw new Error('SESSION_SECRET environment variable is required in production.');
  }

  return process.env.RAG_WORKER_SECRET?.trim() || 'ai-lab-dev-session-secret';
}

export function signSessionToken(
  userId: string,
  expiresAtMs: number = Date.now() + SESSION_MAX_AGE_SECONDS * 1000
): string {
  const payload = `${userId}.${expiresAtMs}`;
  const hmac = crypto
    .createHmac('sha256', getSessionSecret())
    .update(payload)
    .digest('base64url');
  return `${payload}.${hmac}`;
}

export function verifySessionToken(token: string): string | null {
  if (isSessionRevoked(token)) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  const [userId, expStr, sig] = parts;
  if (!userId || !expStr || !sig) return null;

  const expMs = Number(expStr);
  if (!Number.isFinite(expMs) || Date.now() >= expMs) {
    return null;
  }

  const payload = `${userId}.${expStr}`;
  const expected = crypto
    .createHmac('sha256', getSessionSecret())
    .update(payload)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expected);
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  return userId;
}

/**
 * Returns the authenticated userId from the signed HTTP-only session cookie,
 * or creates a new anonymous session userId and sets the cookie on the response.
 */
export async function getOrCreateSessionUserId(): Promise<{
  userId: string;
  cookieToSet?: { name: string; value: string; maxAge: number };
}> {
  try {
    const { cookies } = await import('next/headers.js');
    const cookieStore = await cookies();
    const existing = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (existing) {
      const verified = verifySessionToken(existing);
      if (verified) {
        return { userId: verified };
      }
    }
  } catch {
    // cookies() may not be available outside request context
  }

  const newUserId = `user_${crypto.randomUUID()}`;
  const signed = signSessionToken(newUserId);
  return {
    userId: newUserId,
    cookieToSet: {
      name: SESSION_COOKIE_NAME,
      value: signed,
      maxAge: SESSION_MAX_AGE_SECONDS,
    },
  };
}

/**
 * Reads the current session userId from the signed cookie, or falls back to
 * a deterministic per-request/anonymous ID if no cookie is present.
 */
export async function getSessionUserId(): Promise<string> {
  const { userId } = await getOrCreateSessionUserId();
  return userId;
}
