'use client';

import React, { useEffect, useRef } from 'react';
import type { UIMessage } from 'ai';
import { getMessageText } from '@/utils/format-message';
import { ChatMessage } from './ChatMessage';
import { EmptyChat } from './EmptyChat';
import { TypingIndicator } from './TypingIndicator';

interface ChatMessagesProps {
  messages: UIMessage[];
  timestamps: Record<string, string>;
  isSubmitted: boolean;
  isStreaming: boolean;
  onSelectPrompt: (prompt: string) => void;
  onRegenerate: () => void;
}

export function ChatMessages({
  messages,
  timestamps,
  isSubmitted,
  isStreaming,
  onSelectPrompt,
  onRegenerate,
}: ChatMessagesProps) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isSubmitted, isStreaming]);

  const visibleMessages = messages.filter(
    (m) => m.role !== 'assistant' || getMessageText(m).trim().length > 0
  );

  if (visibleMessages.length === 0) {
    return <EmptyChat onSelectPrompt={onSelectPrompt} />;
  }

  const lastAssistantIndex = visibleMessages.findLastIndex(
    (m) => m.role === 'assistant'
  );

  return (
    <div className="flex-1 space-y-5 overflow-y-auto p-6">
      {visibleMessages.map((message, index) => (
        <ChatMessage
          key={message.id}
          message={message}
          timestamp={timestamps[message.id]}
          isLastAssistant={index === lastAssistantIndex}
          onRegenerate={onRegenerate}
          isStreaming={isStreaming || isSubmitted}
        />
      ))}
      {isSubmitted && <TypingIndicator />}
      <div ref={bottomRef} />
    </div>
  );
}
