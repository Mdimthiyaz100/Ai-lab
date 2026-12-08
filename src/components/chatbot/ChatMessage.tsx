'use client';

import React, { useState } from 'react';
import { Sparkles, Copy, Check, RotateCcw } from 'lucide-react';
import type { UIMessage } from 'ai';
import { getMessageText } from '@/utils/format-message';

interface ChatMessageProps {
  message: UIMessage;
  timestamp?: string;
  isLastAssistant?: boolean;
  onRegenerate?: () => void;
  isStreaming?: boolean;
}

function renderInlineMarkdown(text: string): React.ReactNode[] {
  const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g);
  return tokens.map((token, idx) => {
    if (token.startsWith('**') && token.endsWith('**')) {
      return (
        <strong key={idx} className="font-semibold text-slate-900">
          {token.slice(2, -2)}
        </strong>
      );
    }
    if (token.startsWith('`') && token.endsWith('`')) {
      return (
        <code
          key={idx}
          className="rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-xs text-violet-700"
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    const linkMatch = token.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (linkMatch) {
      const [, label, url] = linkMatch;
      const safeUrl =
        url.startsWith('http://') || url.startsWith('https://') ? url : '#';
      return (
        <a
          key={idx}
          href={safeUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-violet-600 underline hover:text-violet-700"
        >
          {label}
        </a>
      );
    }
    return token;
  });
}

function CodeBlock({ language, code }: { language: string; code: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="my-2.5 overflow-hidden rounded-xl border border-slate-800 bg-slate-900 text-slate-100">
      <div className="flex items-center justify-between border-b border-slate-800 px-3.5 py-1.5 text-[11px] text-slate-400">
        <span className="font-mono uppercase">{language || 'code'}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-slate-300 transition-colors hover:bg-slate-800"
        >
          {copied ? (
            <>
              <Check className="h-3 w-3 text-emerald-400" />
              Copied
            </>
          ) : (
            <>
              <Copy className="h-3 w-3" />
              Copy
            </>
          )}
        </button>
      </div>
      <pre className="overflow-x-auto p-3.5 font-mono text-xs leading-relaxed">
        <code>{code}</code>
      </pre>
    </div>
  );
}

function SafeMarkdown({ content }: { content: string }) {
  const segments = content.split(/(```[\s\S]*?```)/g);

  return (
    <div className="space-y-2">
      {segments.map((segment, segIdx) => {
        if (segment.startsWith('```') && segment.endsWith('```')) {
          const inner = segment.slice(3, -3);
          const firstNewline = inner.indexOf('\n');
          const language =
            firstNewline !== -1 ? inner.slice(0, firstNewline).trim() : '';
          const code =
            firstNewline !== -1 ? inner.slice(firstNewline + 1) : inner;
          return <CodeBlock key={segIdx} language={language} code={code} />;
        }

        const lines = segment.split('\n');
        return (
          <div key={segIdx} className="space-y-1.5">
            {lines.map((line, lineIdx) => {
              const trimmed = line.trim();
              if (!trimmed) return <div key={lineIdx} className="h-1" />;

              if (trimmed.startsWith('### ')) {
                return (
                  <h4
                    key={lineIdx}
                    className="pt-1 text-sm font-semibold text-slate-900"
                  >
                    {renderInlineMarkdown(trimmed.slice(4))}
                  </h4>
                );
              }
              if (trimmed.startsWith('## ')) {
                return (
                  <h3
                    key={lineIdx}
                    className="pt-1 text-base font-semibold text-slate-900"
                  >
                    {renderInlineMarkdown(trimmed.slice(3))}
                  </h3>
                );
              }
              if (trimmed.startsWith('# ')) {
                return (
                  <h2
                    key={lineIdx}
                    className="pt-1 text-lg font-bold text-slate-900"
                  >
                    {renderInlineMarkdown(trimmed.slice(2))}
                  </h2>
                );
              }
              if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
                return (
                  <div key={lineIdx} className="flex items-start gap-2 pl-2">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-violet-500" />
                    <span>{renderInlineMarkdown(trimmed.slice(2))}</span>
                  </div>
                );
              }
              const orderedMatch = trimmed.match(/^(\d+)\.\s+(.*)$/);
              if (orderedMatch) {
                return (
                  <div key={lineIdx} className="flex items-start gap-2 pl-2">
                    <span className="font-semibold text-violet-600">
                      {orderedMatch[1]}.
                    </span>
                    <span>{renderInlineMarkdown(orderedMatch[2])}</span>
                  </div>
                );
              }

              return <p key={lineIdx}>{renderInlineMarkdown(line)}</p>;
            })}
          </div>
        );
      })}
    </div>
  );
}

export function ChatMessage({
  message,
  timestamp,
  isLastAssistant,
  onRegenerate,
  isStreaming,
}: ChatMessageProps) {
  const [copied, setCopied] = useState(false);
  const text = getMessageText(message);
  const isUser = message.role === 'user';

  const handleCopy = async () => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  if (isUser) {
    return (
      <div className="flex flex-col items-end gap-1">
        <div className="flex items-start justify-end gap-3">
          <div className="max-w-[78%] rounded-2xl rounded-tr-sm bg-violet-100/90 px-4 py-3 text-sm text-slate-800 shadow-xs whitespace-pre-wrap">
            {text}
          </div>
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-violet-600 text-xs font-semibold text-white">
            MI
          </div>
        </div>
        {timestamp && (
          <span className="pr-11 text-[11px] text-slate-400">{timestamp}</span>
        )}
      </div>
    );
  }

  return (
    <div className="flex items-start justify-start gap-3">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-violet-100 text-violet-600">
        <Sparkles className="h-4 w-4" />
      </div>
      <div className="max-w-[82%] space-y-1.5">
        <div className="rounded-2xl rounded-tl-sm border border-slate-200/80 bg-white px-5 py-4 text-sm leading-relaxed text-slate-700 shadow-xs">
          <SafeMarkdown content={text} />
        </div>

        <div className="flex items-center gap-3 px-1 text-slate-400">
          {timestamp && (
            <span className="text-[11px] text-slate-400">{timestamp}</span>
          )}
          <button
            type="button"
            onClick={handleCopy}
            aria-label="Copy response"
            className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] transition-colors hover:bg-slate-100 hover:text-slate-700"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-500" />
                Copied
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Copy
              </>
            )}
          </button>

          {isLastAssistant && onRegenerate && !isStreaming && (
            <button
              type="button"
              onClick={onRegenerate}
              aria-label="Regenerate response"
              className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] transition-colors hover:bg-slate-100 hover:text-slate-700"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Regenerate
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
