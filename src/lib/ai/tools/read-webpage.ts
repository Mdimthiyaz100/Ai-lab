import { tool } from 'ai';
import { z } from 'zod';

const TIMEOUT_MS = 12_000;
const MAX_CONTENT_CHARS = 8_000;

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
      const parsed = new URL(url);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        return { url, opened: false, error: 'Unsupported URL protocol.' };
      }

      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'User-Agent': 'AI-Lab-Research-Agent/1.0',
        },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });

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
