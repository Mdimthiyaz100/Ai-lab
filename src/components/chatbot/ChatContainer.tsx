'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport } from 'ai';
import { AlertCircle } from 'lucide-react';
import type { FreeLLMModelInfo } from '@/lib/ai/freellmapi';
import { ChatHeader } from './ChatHeader';
import { ChatMessages } from './ChatMessages';
import { ChatInput } from './ChatInput';

export function ChatContainer() {
  const [models, setModels] = useState<FreeLLMModelInfo[]>([]);
  const [modelsLoading, setModelsLoading] = useState(true);
  const [modelsError, setModelsError] = useState<string | null>(null);
  const [selectedModel, setSelectedModel] = useState('');
  const [input, setInput] = useState('');
  const [timestamps, setTimestamps] = useState<Record<string, string>>({});

  const transport = useMemo(
    () => new DefaultChatTransport({ api: '/api/freellmapi/chat' }),
    []
  );

  const {
    messages,
    setMessages,
    sendMessage,
    regenerate,
    stop,
    status,
    error,
    clearError,
  } = useChat({ transport });

  useEffect(() => {
    let active = true;
    fetch('/api/freellmapi/models')
      .then(async (res) => {
        const data = (await res.json()) as {
          success?: boolean;
          models?: FreeLLMModelInfo[];
          error?: string;
        };
        if (!active) return;
        if (!res.ok || !data.success || !Array.isArray(data.models)) {
          setModelsError(data.error || 'Failed to load FreeLLMAPI models.');
          return;
        }
        setModels(data.models);
        if (data.models.length > 0) {
          setSelectedModel(data.models[0].id);
        }
      })
      .catch(() => {
        if (active) setModelsError('Unable to reach FreeLLMAPI models.');
      })
      .finally(() => {
        if (active) setModelsLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const isSubmitted = status === 'submitted';
  const isStreaming = status === 'streaming';
  const isLoading = isSubmitted || isStreaming;

  const handleSend = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || isLoading || !selectedModel) return;
    if (error) clearError();
    sendMessage({ text: trimmed }, { body: { model: selectedModel } });
    setInput('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleSend(input);
  };

  const handleNewChat = () => {
    if (isLoading) stop();
    if (error) clearError();
    setMessages([]);
    setTimestamps({});
    setInput('');
  };

  const handleRegenerate = () => {
    if (isLoading || !selectedModel) return;
    if (error) clearError();
    regenerate({ body: { model: selectedModel } });
  };

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-slate-50/40 shadow-xs">
      <ChatHeader
        models={models}
        modelsLoading={modelsLoading}
        modelsError={modelsError}
        selectedModel={selectedModel}
        onModelChange={setSelectedModel}
        onNewChat={handleNewChat}
        disabled={isLoading}
      />

      {(error || modelsError) && (
        <div className="mx-6 mt-4 flex items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>
              {error?.message ||
                modelsError ||
                'Something went wrong while contacting FreeLLMAPI.'}
            </span>
          </div>
          {error && (
            <button
              type="button"
              onClick={() => clearError()}
              className="font-medium underline hover:text-rose-900"
            >
              Dismiss
            </button>
          )}
        </div>
      )}

      <ChatMessages
        messages={messages}
        timestamps={timestamps}
        isSubmitted={isSubmitted}
        isStreaming={isStreaming}
        onSelectPrompt={handleSend}
        onRegenerate={handleRegenerate}
      />

      <ChatInput
        input={input}
        onChange={setInput}
        onSubmit={handleSubmit}
        onStop={stop}
        isLoading={isLoading}
      />
    </div>
  );
}
