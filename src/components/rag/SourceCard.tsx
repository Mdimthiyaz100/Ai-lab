'use client';

import React, { useState } from 'react';
import { Check, Copy, FileText } from 'lucide-react';

export interface RagSourceItem {
  id: string;
  filename: string;
  chunkIndex: number;
  pageNumber?: number;
  score?: number;
  content: string;
}

interface SourceCardProps {
  source: RagSourceItem;
  index: number;
}

export function SourceCard({ source, index }: SourceCardProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(source.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div
      id={`rag-source-${index + 1}`}
      className="flex flex-col justify-between gap-2 rounded-xl border border-purple-100/80 bg-white/90 p-3 text-xs shadow-2xs transition-colors hover:border-purple-200 sm:flex-row sm:items-start"
    >
      <div className="flex min-w-0 items-start gap-2.5 sm:w-5/12">
        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-purple-100 text-[10px] font-bold text-[#7C3AED]">
          {index + 1}
        </span>
        <FileText className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
        <div className="min-w-0">
          <div className="truncate font-semibold text-slate-900">
            {source.filename}
          </div>
          <div className="text-[11px] text-slate-500">
            {typeof source.pageNumber === 'number'
              ? `Page ${source.pageNumber} · `
              : ''}
            Chunk {source.chunkIndex + 1}
            {typeof source.score === 'number'
              ? ` · ${(source.score * 100).toFixed(0)}% match`
              : ''}
          </div>
        </div>
      </div>

      <div className="flex flex-1 items-start justify-between gap-2 rounded-lg bg-slate-50/80 px-2.5 py-2 text-[11px] leading-relaxed text-slate-600">
        <p className="line-clamp-3">&ldquo;{source.content}&rdquo;</p>
        <button
          type="button"
          onClick={handleCopy}
          title="Copy source excerpt"
          aria-label="Copy source excerpt"
          className="shrink-0 rounded-md p-1 text-slate-400 transition-colors hover:bg-purple-100/70 hover:text-[#7C3AED]"
        >
          {copied ? (
            <Check className="h-3.5 w-3.5 text-emerald-600" />
          ) : (
            <Copy className="h-3.5 w-3.5" />
          )}
        </button>
      </div>
    </div>
  );
}
