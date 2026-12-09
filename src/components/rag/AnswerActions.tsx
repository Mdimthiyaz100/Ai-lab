'use client';

import React, { useState } from 'react';
import { Check, Copy, RotateCcw, ThumbsDown, ThumbsUp } from 'lucide-react';

interface AnswerActionsProps {
  content: string;
  onRegenerate?: () => void;
  disabled?: boolean;
}

export function AnswerActions({
  content,
  onRegenerate,
  disabled = false,
}: AnswerActionsProps) {
  const [copied, setCopied] = useState(false);
  const [feedback, setFeedback] = useState<'up' | 'down' | null>(null);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="flex items-center gap-1">
      <button
        type="button"
        onClick={handleCopy}
        disabled={disabled || !content}
        title="Copy answer"
        aria-label="Copy answer"
        className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-purple-50 hover:text-[#7C3AED] disabled:opacity-40"
      >
        {copied ? (
          <Check className="h-3.5 w-3.5 text-emerald-600" />
        ) : (
          <Copy className="h-3.5 w-3.5" />
        )}
      </button>

      {onRegenerate && (
        <button
          type="button"
          onClick={onRegenerate}
          disabled={disabled}
          title="Regenerate response"
          aria-label="Regenerate response"
          className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-purple-50 hover:text-[#7C3AED] disabled:opacity-40"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
      )}

      <button
        type="button"
        onClick={() => setFeedback((prev) => (prev === 'up' ? null : 'up'))}
        disabled={disabled}
        title="Helpful response"
        aria-label="Thumbs up"
        className={`rounded-lg p-1.5 transition-colors disabled:opacity-40 ${
          feedback === 'up'
            ? 'bg-emerald-50 text-emerald-600'
            : 'text-slate-400 hover:bg-purple-50 hover:text-[#7C3AED]'
        }`}
      >
        <ThumbsUp className="h-3.5 w-3.5" />
      </button>

      <button
        type="button"
        onClick={() => setFeedback((prev) => (prev === 'down' ? null : 'down'))}
        disabled={disabled}
        title="Needs improvement"
        aria-label="Thumbs down"
        className={`rounded-lg p-1.5 transition-colors disabled:opacity-40 ${
          feedback === 'down'
            ? 'bg-rose-50 text-rose-600'
            : 'text-slate-400 hover:bg-purple-50 hover:text-[#7C3AED]'
        }`}
      >
        <ThumbsDown className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
