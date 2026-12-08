export interface TextChunk {
  chunkIndex: number;
  content: string;
  pageNumber?: number;
}

export function chunkText(
  text: string,
  options: { chunkSize?: number; chunkOverlap?: number } = {}
): TextChunk[] {
  const chunkSize = options.chunkSize ?? 800;
  const chunkOverlap = options.chunkOverlap ?? 150;

  if (!text.trim()) return [];

  const chunks: TextChunk[] = [];
  let start = 0;
  let index = 0;

  while (start < text.length) {
    const end = Math.min(start + chunkSize, text.length);
    const slice = text.slice(start, end).trim();
    if (slice) {
      chunks.push({
        chunkIndex: index++,
        content: slice,
      });
    }
    if (end >= text.length) break;
    start = Math.max(start + 1, end - chunkOverlap);
  }

  return chunks;
}
