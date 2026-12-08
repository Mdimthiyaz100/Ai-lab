import React from 'react';
import { Sparkles, ArrowUpRight } from 'lucide-react';

interface EmptyChatProps {
  onSelectPrompt: (prompt: string) => void;
}

const SUGGESTED_PROMPTS = [
  'Explain Next.js in simple terms.',
  'What is an AI agent?',
  'Explain AI SDK streaming.',
  'What is the difference between generateText and streamText?',
];

export function EmptyChat({ onSelectPrompt }: EmptyChatProps) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center bg-gradient-to-b from-white via-[#F8F7FC] to-[#F1EAFF]/50 p-6 text-center">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#7628F5] to-[#9747FF] text-white shadow-md shadow-[#7628F5]/25">
        <Sparkles className="h-7 w-7" />
      </div>
      <h3 className="text-xl font-bold text-[#17152F]">
        Welcome to AI Lab Chatbot
      </h3>
      <p className="mt-1.5 max-w-md text-sm text-[#85839A]">
        Ask questions, explore concepts, or pick one of the suggested prompts
        below to start a conversation.
      </p>

      <div className="mt-6 grid w-full max-w-2xl grid-cols-1 gap-2.5 sm:grid-cols-2">
        {SUGGESTED_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            onClick={() => onSelectPrompt(prompt)}
            className="group flex items-center justify-between gap-2 rounded-2xl border border-[#EAE6F2] bg-white px-4 py-3.5 text-left text-xs font-medium text-[#17152F] shadow-xs transition-all hover:-translate-y-0.5 hover:border-[#7628F5]/40 hover:bg-[#F1EAFF]/40 hover:text-[#7628F5]"
          >
            <span>{prompt}</span>
            <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[#85839A] transition-colors group-hover:text-[#7628F5]" />
          </button>
        ))}
      </div>
    </div>
  );
}
