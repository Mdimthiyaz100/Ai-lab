'use client';

import React from 'react';
import { AnswerHeader } from './AnswerHeader';
import { AnswerActions } from './AnswerActions';
import { AnswerContent } from './AnswerContent';
import { SourceCitation } from './SourceCitation';
import type { RagSourceItem } from './SourceCard';

interface AIAnswerProps {
  content: string;
  isStreaming?: boolean;
  sources?: RagSourceItem[];
  generationTimeMs?: number;
  onRegenerate?: () => void;
}

export function AIAnswer({
  content,
  isStreaming = false,
  sources = [],
  generationTimeMs,
  onRegenerate,
}: AIAnswerProps) {
  return (
    <div className="w-full rounded-2xl border border-purple-100/90 bg-white/90 p-4 shadow-xs backdrop-blur-md transition-all">
      <div className="mb-3 flex items-center justify-between gap-2 border-b border-purple-50 pb-2.5">
        <AnswerHeader
          isStreaming={isStreaming}
          sourceCount={sources.length}
          generationTimeMs={generationTimeMs}
        />
        <AnswerActions
          content={content}
          onRegenerate={onRegenerate}
          disabled={isStreaming}
        />
      </div>

      <AnswerContent content={content} />

      <SourceCitation sources={sources} />
    </div>
  );
}
