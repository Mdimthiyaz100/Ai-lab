'use client';

import React from 'react';
import { MessageSquare, Sparkles, ChevronDown, Plus } from 'lucide-react';
import type { FreeLLMModelInfo } from '@/lib/ai/freellmapi';

interface ChatHeaderProps {
  models: FreeLLMModelInfo[];
  modelsLoading: boolean;
  modelsError: string | null;
  selectedModel: string;
  onModelChange: (modelId: string) => void;
  onNewChat: () => void;
  disabled?: boolean;
}

function getProviderGroup(model: FreeLLMModelInfo): string {
  const id = model.id.toLowerCase();
  const owner = (model.owned_by ?? '').toLowerCase();
  if (id.includes('gemini') || owner.includes('google')) {
    return 'Google Gemini';
  }
  if (
    id.includes('groq') ||
    id.includes('llama') ||
    id.includes('mixtral') ||
    owner.includes('groq')
  ) {
    return 'Groq';
  }
  return model.owned_by || 'Other Providers';
}

export function ChatHeader({
  models,
  modelsLoading,
  modelsError,
  selectedModel,
  onModelChange,
  onNewChat,
  disabled,
}: ChatHeaderProps) {
  const grouped = models.reduce<Record<string, FreeLLMModelInfo[]>>(
    (acc, model) => {
      const group = getProviderGroup(model);
      if (!acc[group]) acc[group] = [];
      acc[group].push(model);
      return acc;
    },
    {}
  );

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 bg-white px-6 py-4">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-100 text-violet-600">
          <MessageSquare className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-base font-semibold text-slate-900">AI Chatbot</h2>
          <p className="text-xs text-slate-500">
            Real-time streaming powered by FreeLLMAPI
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2.5">
        <div className="relative flex items-center">
          <Sparkles className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-violet-600" />
          <select
            aria-label="Select AI Model"
            value={selectedModel}
            onChange={(e) => onModelChange(e.target.value)}
            disabled={disabled || modelsLoading || models.length === 0}
            className="appearance-none rounded-xl border border-slate-200 bg-white py-2 pr-8 pl-8 text-xs font-medium text-slate-700 shadow-xs transition-colors hover:border-violet-300 focus:border-violet-500 focus:outline-none disabled:opacity-50"
          >
            {modelsLoading && <option value="">Loading models...</option>}
            {!modelsLoading && modelsError && (
              <option value="">Models unavailable</option>
            )}
            {!modelsLoading &&
              !modelsError &&
              Object.entries(grouped).map(([group, groupModels]) => (
                <optgroup key={group} label={group}>
                  {groupModels.map((model) => (
                    <option key={model.id} value={model.id}>
                      {model.id}
                    </option>
                  ))}
                </optgroup>
              ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-2.5 h-3.5 w-3.5 text-slate-400" />
        </div>

        <button
          type="button"
          onClick={onNewChat}
          className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#7628F5] to-[#9747FF] px-3.5 py-2 text-xs font-medium text-white shadow-xs transition-all hover:brightness-110"
        >
          <Plus className="h-3.5 w-3.5" />
          New Chat
        </button>
      </div>
    </div>
  );
}
