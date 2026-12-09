import { tool } from 'ai';
import { z } from 'zod';
import { lookup } from 'node:dns/promises';
import net from 'node:net';

const TIMEOUT_MS = 12_000;
const MAX_CONTENT_CHARS = 8_000;
const MAX_REDIRECTS = 3;

function isPrivateOrReservedIp(ip: string): boolean {
  const normalized = ip.toLowerCase();
  if (net.isIPv4(normalized)) {
    const parts = normalized.split('.').map(Number);
    const [a, b] = parts;
    if (a === 10) return true; // 10.0.0.0/8
    if (a === 127) return true; // 127.0.0.0/8 loopback
    if (a === 0) return true; // 0.0.0.0/8
    if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local & cloud metadata
    if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
    if (a === 192 && b === 168) return true; // 192.168.0.0/16
    if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
    return false;
  }

  if (net.isIPv6(normalized)) {
    if (normalized === '::1' || normalized === '::') return true;
    if (normalized.startsWith('fc') || normalized.startsWith('fd')) return true; // ULA fc00::/7
    if (normalized.startsWith('fe80:')) return true; // link-local fe80::/10
    if (normalized.startsWith('::ffff:')) {
      const v4 = normalized.slice(7);
      if (net.isIPv4(v4)) return isPrivateOrReservedIp(v4);
    }
    return false;
  }

  return true;
}

async function assertSafePublicUrl(rawUrl: string): Promise<URL> {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Unsupported URL protocol.');
  }

  const hostname = parsed.hostname.replace(/^\[|\]$/g, '').toLowerCase();
  if (
    hostname === 'localhost' ||
    hostname.endsWith('.localhost') ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal')
  ) {
    throw new Error('Blocked internal or localhost URL.');
  }

  if (net.isIP(hostname)) {
    if (isPrivateOrReservedIp(hostname)) {
      throw new Error('Blocked private or reserved IP address.');
    }
    return parsed;
  }

  const records = await lookup(hostname, { all: true });
  if (records.length === 0) {
    throw new Error('Could not resolve hostname.');
  }
  for (const record of records) {
    if (isPrivateOrReservedIp(record.address)) {
      throw new Error('Blocked URL resolving to private or reserved IP.');
    }
  }

  return parsed;
}

function extractReadableText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export const readWebpageTool = tool({
  description:
    'Open and read the actual text content of a webpage URL for Deep Research analysis.',
  inputSchema: z.object({
    url: z.string().url().describe('The full http/https URL to read'),
  }),
  execute: async ({ url }) => {
    try {
      let currentUrl = (await assertSafePublicUrl(url)).toString();
      let response: Response | null = null;

      for (let i = 0; i <= MAX_REDIRECTS; i++) {
        response = await fetch(currentUrl, {
          method: 'GET',
          headers: {
            'User-Agent': 'AI-Lab-Research-Agent/1.0',
          },
          redirect: 'manual',
          signal: AbortSignal.timeout(TIMEOUT_MS),
        });

        if (response.status >= 300 && response.status < 400) {
          const location = response.headers.get('location');
          if (!location) {
            return { url, opened: false, error: 'Redirect missing location header.' };
          }
          const nextUrl = new URL(location, currentUrl).toString();
          currentUrl = (await assertSafePublicUrl(nextUrl)).toString();
          continue;
        }
        break;
      }

      if (!response) {
        return { url, opened: false, error: 'No response received.' };
      }
      if (response.status >= 300 && response.status < 400) {
        return { url, opened: false, error: 'Too many redirects.' };
      }

      if (!response.ok) {
        return {
          url,
          opened: false,
          status: response.status,
          error: `HTTP ${response.status} when opening webpage.`,
        };
      }

      const raw = await response.text();
      const text = extractReadableText(raw);
      if (!text) {
        return {
          url,
          opened: false,
          status: response.status,
          error: 'No readable text content found on this webpage.',
        };
      }

      return {
        url,
        opened: true,
        status: response.status,
        contentLength: text.length,
        content: text.slice(0, MAX_CONTENT_CHARS),
      };
    } catch (err) {
      if (err instanceof Error && err.name === 'TimeoutError') {
        return { url, opened: false, error: 'Timed out opening webpage.' };
      }
      return { url, opened: false, error: 'Failed to fetch webpage.' };
    }
  },
});
