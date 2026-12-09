'use client';

import React from 'react';
import { FileText, Sparkles } from 'lucide-react';

interface SuggestedQuestionsProps {
  selectedCount: number;
  totalCount: number;
  onSelectQuestion: (question: string) => void;
}

const DEFAULT_QUESTIONS = [
  'What is this document about?',
  'What is the main technology stack?',
  'Summarize the key work experience and projects.',
  'List the core skills and tools mentioned.',
];

export function SuggestedQuestions({
  selectedCount,
  totalCount,
  onSelectQuestion,
}: SuggestedQuestionsProps) {
  const scopeLabel =
    selectedCount > 0
      ? `Searching ${selectedCount} selected ${selectedCount === 1 ? 'document' : 'documents'}`
      : totalCount > 0
        ? `Searching all ${totalCount} uploaded ${totalCount === 1 ? 'document' : 'documents'}`
        : 'Upload a PDF, DOCX, TXT, or Markdown file to get started';

  return (
    <div className="flex h-full flex-col items-center justify-center px-4 py-8 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-purple-100 to-indigo-100 text-[#7C3AED] shadow-2xs">
        <FileText className="h-6 w-6" />
      </div>
      <h3 className="mt-3 text-base font-semibold text-slate-900">
        Ask anything about your documents
      </h3>
      <p className="mt-1 text-xs text-slate-500">{scopeLabel}</p>

      <div className="mt-5 grid w-full max-w-lg grid-cols-1 gap-2 sm:grid-cols-2">
        {DEFAULT_QUESTIONS.map((q) => (
          <button
            key={q}
            type="button"
            onClick={() => onSelectQuestion(q)}
            className="group flex items-start gap-2 rounded-xl border border-purple-100 bg-white/80 px-3 py-2.5 text-left text-xs font-medium text-slate-700 shadow-2xs transition-all hover:border-[#7C3AED]/40 hover:bg-purple-50/60 hover:text-[#7C3AED]"
          >
            <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#7C3AED]/70 group-hover:text-[#7C3AED]" />
            <span>{q}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
