'use client';

import React from 'react';
import { Sparkles } from 'lucide-react';

interface AnswerHeaderProps {
  isStreaming?: boolean;
  sourceCount?: number;
  generationTimeMs?: number;
}

export function AnswerHeader({
  isStreaming = false,
  sourceCount = 0,
  generationTimeMs,
}: AnswerHeaderProps) {
  const statusText = isStreaming
    ? 'Generating response...'
    : sourceCount > 0
      ? `Retrieved from ${sourceCount} ${sourceCount === 1 ? 'source' : 'sources'}`
      : 'Knowledge Base Answer';

  const timeLabel =
    typeof generationTimeMs === 'number' && generationTimeMs > 0
      ? `${(generationTimeMs / 1000).toFixed(1)}s`
      : null;

  return (
    <div className="flex items-center gap-2.5">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#7C3AED] to-indigo-600 text-white shadow-xs">
        <Sparkles className="h-4 w-4" />
      </div>
      <div className="min-w-0">
        <div className="text-sm font-semibold text-slate-900">
          AI Lab Assistant
        </div>
        <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
          <span
            className={`inline-block h-1.5 w-1.5 rounded-full ${
              isStreaming ? 'animate-pulse bg-[#7C3AED]' : 'bg-emerald-500'
            }`}
          />
          <span>{statusText}</span>
          {timeLabel && <span>· {timeLabel}</span>}
        </div>
      </div>
    </div>
  );
}
