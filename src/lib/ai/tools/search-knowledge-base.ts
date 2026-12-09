import { tool } from 'ai';
import { z } from 'zod';
import { retrieveRelevantChunks } from '@/lib/rag/retriever';
import { getSessionUserId } from '@/lib/auth/session';

export const searchKnowledgeBaseTool = tool({
  description:
    'Search the user Knowledge Base for relevant information from uploaded PDF, DOCX, TXT, and Markdown documents.',
  inputSchema: z.object({
    query: z.string().min(1).describe('The search query'),
    topK: z.number().int().min(1).max(8).optional(),
  }),
  execute: async ({ query, topK = 5 }) => {
    try {
      const userId = await getSessionUserId();
      const chunks = await retrieveRelevantChunks({
        userId,
        query,
        topK,
        minScore: 0.2,
      });

      if (chunks.length === 0) {
        return {
          query,
          count: 0,
          results: [],
          message: 'No matching chunks found in the Knowledge Base.',
        };
      }

      return {
        query,
        count: chunks.length,
        results: chunks.map((c) => ({
          filename: c.filename,
          chunkIndex: c.chunkIndex,
          score: Number(c.score.toFixed(3)),
          content: c.content,
        })),
      };
    } catch (err) {
      return {
        error:
          err instanceof Error
            ? err.message
            : 'Failed to search Knowledge Base.',
      };
    }
  },
});
