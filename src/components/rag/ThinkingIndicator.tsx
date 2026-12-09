'use client';

import React from 'react';
import { Sparkles } from 'lucide-react';

export function ThinkingIndicator() {
  return (
    <div className="rounded-2xl border border-purple-100/80 bg-white/85 p-4 shadow-xs backdrop-blur-md">
      <div className="flex items-center gap-2.5">
        <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-[#7C3AED] to-indigo-600 text-white">
          <Sparkles className="h-4 w-4 animate-pulse" />
        </div>
        <div>
          <div className="text-sm font-semibold text-slate-900">
            AI Lab Assistant
          </div>
          <div className="flex items-center gap-1.5 text-[11px] text-[#7C3AED]">
            <span className="inline-block h-1.5 w-1.5 animate-ping rounded-full bg-[#7C3AED]" />
            <span>Searching Knowledge Base &amp; synthesizing answer...</span>
          </div>
        </div>
      </div>
      <div className="mt-3 space-y-2">
        <div className="h-3 w-11/12 animate-pulse rounded-md bg-purple-100/70" />
        <div className="h-3 w-4/5 animate-pulse rounded-md bg-purple-100/50" />
        <div className="h-3 w-2/3 animate-pulse rounded-md bg-purple-100/40" />
      </div>
    </div>
  );
}
