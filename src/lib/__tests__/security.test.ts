import test from 'node:test';
import assert from 'node:assert/strict';
import { getFreeLLMConfig } from '../ai/freellmapi';
import {
  rotateSessionToken,
  signSessionToken,
  verifySessionToken,
} from '../auth/session';
import { checkDistributedRateLimit, checkRateLimit } from '../security/rate-limit';
import { validateFileSignature } from '../security/file-validation';
import { validateSameOrigin } from '../security/csrf';

test('FreeLLMAPI rejects localhost in production', () => {
  const prevEnv = process.env.NODE_ENV;
  const prevUrl = process.env.FREELLMAPI_BASE_URL;
  const prevKey = process.env.FREELLMAPI_API_KEY;
  try {
    (process.env as Record<string, string | undefined>).NODE_ENV = 'production';
    process.env.FREELLMAPI_BASE_URL = 'http://127.0.0.1:31415/v1';
    process.env.FREELLMAPI_API_KEY = 'test-key';
    assert.throws(() => getFreeLLMConfig(), /cannot point to localhost/i);
  } finally {
    (process.env as Record<string, string | undefined>).NODE_ENV = prevEnv;
    process.env.FREELLMAPI_BASE_URL = prevUrl;
    process.env.FREELLMAPI_API_KEY = prevKey;
  }
});

test('FreeLLMAPI accepts localhost in development', () => {
  const prevEnv = process.env.NODE_ENV;
  const prevUrl = process.env.FREELLMAPI_BASE_URL;
  const prevKey = process.env.FREELLMAPI_API_KEY;
  try {
    (process.env as Record<string, string | undefined>).NODE_ENV = 'development';
    process.env.FREELLMAPI_BASE_URL = 'http://localhost:31415/v1';
    process.env.FREELLMAPI_API_KEY = 'test-key';
    const cfg = getFreeLLMConfig();
    assert.equal(cfg.baseURL, 'http://localhost:31415/v1');
  } finally {
    (process.env as Record<string, string | undefined>).NODE_ENV = prevEnv;
    process.env.FREELLMAPI_BASE_URL = prevUrl;
    process.env.FREELLMAPI_API_KEY = prevKey;
  }
});

test('Session token validates signature and rejects tampering/expiration', () => {
  const token = signSessionToken('user_123', Date.now() + 60_000);
  assert.equal(verifySessionToken(token), 'user_123');

  const tampered = token.slice(0, -1) + (token.endsWith('a') ? 'b' : 'a');
  assert.equal(verifySessionToken(tampered), null);

  const expired = signSessionToken('user_123', Date.now() - 1_000);
  assert.equal(verifySessionToken(expired), null);
});

test('Rate limiter enforces limit and returns retryAfterSeconds', () => {
  const key = `test-rl-${Date.now()}`;
  assert.equal(checkRateLimit(key, 2, 60_000).allowed, true);
  assert.equal(checkRateLimit(key, 2, 60_000).allowed, true);
  const third = checkRateLimit(key, 2, 60_000);
  assert.equal(third.allowed, false);
  assert.ok(third.retryAfterSeconds >= 1);
});

test('Distributed rate limiter requires Upstash in production', async () => {
  const prevEnv = process.env.NODE_ENV;
  const prevUrl = process.env.UPSTASH_REDIS_REST_URL;
  const prevToken = process.env.UPSTASH_REDIS_REST_TOKEN;
  try {
    (process.env as Record<string, string | undefined>).NODE_ENV = 'production';
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
    await assert.rejects(
      () => checkDistributedRateLimit('prod-key', 10, 60_000),
      /UPSTASH_REDIS_REST_URL/i
    );
  } finally {
    (process.env as Record<string, string | undefined>).NODE_ENV = prevEnv;
    process.env.UPSTASH_REDIS_REST_URL = prevUrl;
    process.env.UPSTASH_REDIS_REST_TOKEN = prevToken;
  }
});

test('Session rotation revokes old token and issues valid new token', () => {
  const oldToken = signSessionToken('user_rotate', Date.now() + 60_000);
  const newToken = rotateSessionToken(oldToken);
  assert.ok(newToken);
  assert.equal(verifySessionToken(oldToken), null);
  assert.equal(verifySessionToken(newToken), 'user_rotate');
});

test('File signature validation blocks spoofed files', () => {
  assert.equal(validateFileSignature(Buffer.from('%PDF-1.7\n'), '.pdf'), true);
  assert.equal(validateFileSignature(Buffer.from('MZ\x90\x00exe'), '.pdf'), false);
  assert.equal(
    validateFileSignature(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), '.png'),
    true
  );
  assert.equal(validateFileSignature(Buffer.from('not-a-png'), '.png'), false);
});

test('CSRF same-origin validation blocks cross-origin requests', () => {
  const sameOriginReq = new Request('https://example.com/api/rag/upload', {
    headers: { origin: 'https://example.com', host: 'example.com' },
  });
  const crossOriginReq = new Request('https://example.com/api/rag/upload', {
    headers: { origin: 'https://evil.com', host: 'example.com' },
  });
  assert.equal(validateSameOrigin(sameOriginReq), true);
  assert.equal(validateSameOrigin(crossOriginReq), false);
});
