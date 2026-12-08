import { tool } from 'ai';
import { z } from 'zod';
import { getFreeLLMConfig } from '@/lib/ai/freellmapi';

const TIMEOUT_MS = 15_000;

export const webSearchTool = tool({
  description:
    'Search the web for latest information, current events, documentation, and online research using FreeLLMAPI.',
  inputSchema: z.object({
    query: z.string().min(1).describe('The search query'),
    maxResults: z
      .number()
      .int()
      .min(1)
      .max(5)
      .optional()
      .describe('Maximum number of search results (1-5, default 5)'),
  }),
  execute: async ({ query, maxResults = 5 }) => {
    try {
      const { baseURL, apiKey } = getFreeLLMConfig();

      const response = await fetch(`${baseURL}/search`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          query: query.trim(),
          max_results: maxResults,
        }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });

      if (!response.ok) {
        if (response.status === 401 || response.status === 403) {
          return { error: 'Invalid or unauthorized FreeLLMAPI API key.' };
        }
        if (response.status === 429) {
          return {
            error: 'FreeLLMAPI search rate limit exceeded. Please try again later.',
          };
        }
        return {
          error: `FreeLLMAPI search failed with HTTP ${response.status}.`,
        };
      }

      const data = (await response.json()) as {
        query?: string;
        provider?: string;
        engine?: string;
        results?: Array<{
          title?: string;
          url?: string;
          content?: string;
          published_date?: string;
        }>;
      };

      const results = (data.results ?? []).map((r) => ({
        title: r.title || 'Untitled',
        url: r.url || '',
        content: r.content || '',
        publishedDate: r.published_date,
      }));

      return {
        query: data.query || query.trim(),
        provider: data.provider || 'freellmapi',
        engine: data.engine,
        count: results.length,
        results,
      };
    } catch (err) {
      if (err instanceof Error && err.name === 'TimeoutError') {
        return { error: 'Web search timed out. Please try again.' };
      }
      return { error: 'Network error while contacting FreeLLMAPI search.' };
    }
  },
});
