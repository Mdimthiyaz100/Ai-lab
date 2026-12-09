import test from 'node:test';
import assert from 'node:assert/strict';
import { getFreeLLMConfig } from '../ai/freellmapi';
import { signSessionToken, verifySessionToken } from '../auth/session';
import { checkRateLimit } from '../security/rate-limit';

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
