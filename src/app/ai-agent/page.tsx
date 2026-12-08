'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport, type UIMessage } from 'ai';
import {
  Bot,
  Plus,
  Wrench,
  CheckCircle2,
  Activity,
  Send,
  Square,
  Paperclip,
  AlertCircle,
  Sparkles,
  ArrowUpRight,
  Calculator,
  Loader2,
  CloudSun,
  Droplets,
  Wind,
  Globe,
  ExternalLink,
  FileText,
  X,
  Image as ImageIcon,
  FolderOpen,
  Telescope,
  Brush,
  Brain,
  LayoutTemplate,
  Presentation,
} from 'lucide-react';
import { MainLayout } from '@/components/layout/MainLayout';

const SUGGESTED_PROMPTS = [
  'Calculate 250 × 40 and add 500.',
  'Analyze a given task.',
  'Search for information.',
  'Perform multiple operations.',
];

function getMessageText(message: UIMessage): string {
  if (!message.parts) return '';
  return message.parts
    .filter((p): p is { type: 'text'; text: string } => p.type === 'text')
    .map((p) => p.text)
    .join('');
}

interface UploadedAttachment {
  id: string;
  name: string;
  kind: 'image' | 'document';
  mimeType: string;
  size: number;
  dataUrl?: string;
  extractedText?: string;
}

export default function AIAgentPage() {
  const [input, setInput] = useState('');
  const [attachments, setAttachments] = useState<UploadedAttachment[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [webSearchMode, setWebSearchMode] = useState(false);
  const [deepResearchMode, setDeepResearchMode] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [libraryFiles, setLibraryFiles] = useState<UploadedAttachment[]>([]);
  const menuRef = useRef<HTMLDivElement>(null);
  const pdfInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    if (menuOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [menuOpen]);

  const transport = useMemo(
    () => new DefaultChatTransport({ api: '/api/ai-agent' }),
    []
  );

  const {
    messages,
    setMessages,
    sendMessage,
    stop,
    status,
    error,
    clearError,
  } = useChat({ transport });

  const isLoading = status === 'submitted' || status === 'streaming';
  const tasksCompleted = messages.filter((m) => m.role === 'assistant').length;

  const handleUploadFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (files.length === 0) return;

    setUploadError(null);
    setIsUploading(true);

    try {
      const formData = new FormData();
      for (const file of files) {
        formData.append('files', file);
      }

      const res = await fetch('/api/ai-agent/upload', {
        method: 'POST',
        body: formData,
      });

      const data = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        files?: UploadedAttachment[];
        error?: string;
      };

      if (!res.ok || !data.success || !Array.isArray(data.files)) {
        setUploadError(data.error || 'Failed to upload file(s).');
        return;
      }

      setAttachments((prev) => [...prev, ...data.files!]);
      setLibraryFiles((prev) => [...data.files!, ...prev].slice(0, 20));
    } catch {
      setUploadError('Network error while uploading file(s).');
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSend = (text: string) => {
    const trimmed = text.trim();
    if ((!trimmed && attachments.length === 0) || isLoading || isUploading) {
      return;
    }
    if (error) clearError();
    setUploadError(null);

    const docContext = attachments
      .filter((a) => a.kind === 'document' && a.extractedText)
      .map((a) => `[Attached File: ${a.name}]\n${a.extractedText}`)
      .join('\n\n');

    const baseText = docContext
      ? `${docContext}\n\nUser Question: ${trimmed || 'Please analyze the attached document(s).'}`
      : trimmed || 'Please analyze the attached image(s).';

    const finalText = deepResearchMode
      ? `[Deep Research] ${baseText}`
      : webSearchMode
        ? `[Use Web Search] ${baseText}`
        : baseText;

    const imageFiles = attachments
      .filter((a) => a.kind === 'image' && a.dataUrl)
      .map((a) => ({
        type: 'file' as const,
        filename: a.name,
        mediaType: a.mimeType,
        url: a.dataUrl!,
      }));

    sendMessage({
      text: finalText,
      files: imageFiles.length > 0 ? imageFiles : undefined,
    });
    setInput('');
    setAttachments([]);
    setTimeout(() => {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, 50);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleSend(input);
  };

  const handleNewConversation = () => {
    if (isLoading) stop();
    if (error) clearError();
    setMessages([]);
    setInput('');
  };

  return (
    <MainLayout>
      <div className="mx-auto flex h-full max-w-5xl flex-col space-y-5">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#EAE6F2] bg-white px-6 py-4 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F1EAFF] text-[#7628F5]">
              <Bot className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-semibold text-[#17152F]">
                  AI Agent
                </h1>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  Online
                </span>
              </div>
              <p className="text-xs text-[#85839A]">
                Intelligent AI assistant that can execute tasks using tools.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleNewConversation}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#7628F5] to-[#9747FF] px-4 py-2 text-xs font-medium text-white shadow-xs transition-all hover:brightness-110"
          >
            <Plus className="h-3.5 w-3.5" />
            New Conversation
          </button>
        </div>

        {/* Agent Information Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="flex items-center gap-3 rounded-2xl border border-[#EAE6F2] bg-white p-4 shadow-xs">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F1EAFF] text-[#7628F5]">
              <Wrench className="h-5 w-5" />
            </div>
            <div>
              <div className="text-xs text-[#85839A]">Available Tools</div>
              <div className="text-sm font-semibold text-[#17152F]">
                Calculator, Weather, Web Search
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-2xl border border-[#EAE6F2] bg-white p-4 shadow-xs">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <div>
              <div className="text-xs text-[#85839A]">Tasks Completed</div>
              <div className="text-sm font-semibold text-[#17152F]">
                {tasksCompleted}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-2xl border border-[#EAE6F2] bg-white p-4 shadow-xs">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
              <Activity className="h-5 w-5" />
            </div>
            <div>
              <div className="text-xs text-[#85839A]">Agent Status</div>
              <div className="text-sm font-semibold text-[#17152F]">
                {isLoading ? 'Executing...' : 'Ready'}
              </div>
            </div>
          </div>
        </div>

        {error && (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error.message || 'Agent execution failed.'}</span>
            </div>
            <button
              type="button"
              onClick={() => clearError()}
              className="font-medium underline hover:text-rose-900"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Main Chat Interface */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            if (e.dataTransfer.files?.length) {
              handleUploadFiles(e.dataTransfer.files);
            }
          }}
          className={`flex flex-1 flex-col overflow-hidden rounded-2xl border bg-white shadow-xs transition-colors ${
            isDragging ? 'border-[#7628F5] ring-2 ring-[#F1EAFF]' : 'border-[#EAE6F2]'
          }`}
        >
          {messages.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center bg-gradient-to-b from-white via-[#F8F7FC] to-[#F1EAFF]/50 p-6 text-center">
              <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#7628F5] to-[#9747FF] text-white shadow-md shadow-[#7628F5]/25">
                <Bot className="h-7 w-7" />
              </div>
              <h2 className="text-xl font-bold text-[#17152F]">
                Hello! I&apos;m your AI Agent.
              </h2>
              <p className="mt-1.5 max-w-md text-sm text-[#85839A]">
                Give me a task, and I&apos;ll figure out how to complete it.
              </p>

              <div className="mt-6 grid w-full max-w-2xl grid-cols-1 gap-2.5 sm:grid-cols-2">
                {SUGGESTED_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => handleSend(prompt)}
                    className="group flex items-center justify-between gap-2 rounded-2xl border border-[#EAE6F2] bg-white px-4 py-3.5 text-left text-xs font-medium text-[#17152F] shadow-xs transition-all hover:-translate-y-0.5 hover:border-[#7628F5]/40 hover:bg-[#F1EAFF]/40 hover:text-[#7628F5]"
                  >
                    <span>{prompt}</span>
                    <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[#85839A] group-hover:text-[#7628F5]" />
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="flex-1 space-y-5 overflow-y-auto bg-[#F8F7FC]/50 p-6">
              {messages.map((message) => {
                const isUser = message.role === 'user';
                const text = getMessageText(message);
                const toolParts = (message.parts ?? []).filter(
                  (p) =>
                    p.type.startsWith('tool-') || p.type === 'dynamic-tool'
                );

                if (isUser) {
                  return (
                    <div
                      key={message.id}
                      className="flex items-start justify-end gap-3"
                    >
                      <div className="max-w-[78%] rounded-2xl rounded-tr-sm bg-[#F1EAFF] px-4 py-3 text-sm text-[#17152F] shadow-xs">
                        {text}
                      </div>
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#7628F5] to-[#9747FF] text-xs font-semibold text-white">
                        M
                      </div>
                    </div>
                  );
                }

                return (
                  <div
                    key={message.id}
                    className="flex items-start justify-start gap-3"
                  >
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F1EAFF] text-[#7628F5]">
                      <Sparkles className="h-4 w-4" />
                    </div>
                    <div className="max-w-[82%] space-y-2.5">
                      {toolParts.length > 0 && (() => {
                        const searchParts = toolParts.filter(
                          (p) =>
                            (p as { toolName?: string }).toolName === 'webSearch' ||
                            p.type === 'tool-webSearch'
                        );
                        const readParts = toolParts.filter(
                          (p) =>
                            (p as { toolName?: string }).toolName === 'readWebpage' ||
                            p.type === 'tool-readWebpage'
                        );
                        if (searchParts.length === 0 && readParts.length === 0) {
                          return null;
                        }
                        const uniqueUrls = new Set<string>();
                        for (const sp of searchParts) {
                          const out = (sp as { output?: { results?: Array<{ url?: string }> } }).output;
                          for (const r of out?.results ?? []) {
                            if (r.url) uniqueUrls.add(r.url);
                          }
                        }
                        const openedCount = readParts.filter(
                          (rp) => (rp as { output?: { opened?: boolean } }).output?.opened === true
                        ).length;
                        return (
                          <div className="flex flex-wrap gap-2 rounded-xl border border-[#EAE6F2] bg-[#F8F7FC] px-3 py-2 text-[11px] text-[#17152F]">
                            <span>Searches: <strong>{searchParts.length}</strong></span>
                            <span>·</span>
                            <span>Unique Sources: <strong>{uniqueUrls.size}</strong></span>
                            <span>·</span>
                            <span>Webpages Opened: <strong>{openedCount}/{readParts.length}</strong></span>
                          </div>
                        );
                      })()}

                      {toolParts.map((part, idx) => {
                        const toolPart = part as {
                          type: string;
                          toolName?: string;
                          state?: string;
                          input?: unknown;
                          output?: unknown;
                        };
                        const name =
                          toolPart.toolName ||
                          part.type.replace(/^tool-/, '') ||
                          'Tool';
                        const isDone = toolPart.state === 'output-available';
                        return (
                          <div
                            key={idx}
                            className="rounded-xl border border-[#EAE6F2] bg-white p-3.5 text-xs shadow-xs"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 font-semibold text-[#17152F]">
                                {name === 'weather' ? (
                                  <CloudSun className="h-3.5 w-3.5 text-[#7628F5]" />
                                ) : name === 'webSearch' ? (
                                  <Globe className="h-3.5 w-3.5 text-[#7628F5]" />
                                ) : (
                                  <Calculator className="h-3.5 w-3.5 text-[#7628F5]" />
                                )}
                                <span className="capitalize">
                                  {name === 'webSearch' ? 'Web Search' : name}
                                </span>
                              </div>
                              <span
                                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                                  isDone
                                    ? 'bg-emerald-50 text-emerald-700'
                                    : 'bg-[#F1EAFF] text-[#7628F5]'
                                }`}
                              >
                                {isDone ? (
                                  <>
                                    <CheckCircle2 className="h-3 w-3" />
                                    Completed
                                  </>
                                ) : (
                                  <>
                                    <Loader2 className="h-3 w-3 animate-spin" />
                                    Running
                                  </>
                                )}
                              </span>
                            </div>
                            {toolPart.output !== undefined && (() => {
                              const out = toolPart.output as {
                                error?: string;
                                query?: string;
                                count?: number;
                                results?: Array<{
                                  title: string;
                                  url: string;
                                }>;
                                location?: { city?: string; country?: string };
                                current?: {
                                  temperatureC?: number;
                                  condition?: string;
                                  humidityPercent?: number;
                                  windSpeedKmh?: number;
                                };
                              };
                              if (name === 'webSearch' && Array.isArray(out?.results)) {
                                return (
                                  <div className="mt-2.5 space-y-1.5 rounded-lg bg-[#F8F7FC] p-3">
                                    <div className="text-[11px] font-medium text-[#85839A]">
                                      Query: &ldquo;{out.query}&rdquo; ·{' '}
                                      {out.count ?? out.results.length} results
                                    </div>
                                    <div className="space-y-1">
                                      {out.results.map((r, rIdx) => (
                                        <a
                                          key={rIdx}
                                          href={r.url}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="flex items-center justify-between gap-2 rounded-md bg-white px-2.5 py-1.5 text-[11px] font-medium text-[#7628F5] hover:bg-[#F1EAFF]/60"
                                        >
                                          <span className="truncate">
                                            {r.title}
                                          </span>
                                          <ExternalLink className="h-3 w-3 shrink-0" />
                                        </a>
                                      ))}
                                    </div>
                                  </div>
                                );
                              }
                              if (name === 'weather' && out?.current && out?.location) {
                                return (
                                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-[#F8F7FC] px-3.5 py-2.5">
                                    <div>
                                      <div className="font-semibold text-[#17152F]">
                                        {out.location.city}
                                        {out.location.country
                                          ? `, ${out.location.country}`
                                          : ''}
                                      </div>
                                      <div className="text-[11px] text-[#85839A]">
                                        {out.current.condition}
                                      </div>
                                    </div>
                                    <div className="flex items-center gap-3 text-[11px] text-[#17152F]">
                                      <span className="text-sm font-bold text-[#7628F5]">
                                        {out.current.temperatureC}°C
                                      </span>
                                      <span className="inline-flex items-center gap-1 text-[#85839A]">
                                        <Droplets className="h-3 w-3" />
                                        {out.current.humidityPercent}%
                                      </span>
                                      <span className="inline-flex items-center gap-1 text-[#85839A]">
                                        <Wind className="h-3 w-3" />
                                        {out.current.windSpeedKmh} km/h
                                      </span>
                                    </div>
                                  </div>
                                );
                              }
                              return (
                                <div className="mt-2 rounded-lg bg-[#F8F7FC] px-3 py-2 font-mono text-[11px] text-[#17152F]">
                                  Result:{' '}
                                  {typeof toolPart.output === 'string'
                                    ? toolPart.output
                                    : JSON.stringify(toolPart.output)}
                                </div>
                              );
                            })()}
                          </div>
                        );
                      })}

                      {text && (
                        <div className="rounded-2xl rounded-tl-sm border border-[#EAE6F2] bg-white px-5 py-4 text-sm leading-relaxed text-[#17152F] shadow-xs whitespace-pre-wrap">
                          {text}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}

              {status === 'submitted' && (
                <div className="flex items-center gap-2 text-xs text-[#85839A]">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#7628F5]" />
                  Agent is thinking...
                </div>
              )}
              <div ref={bottomRef} />
            </div>
          )}

          {/* Input Area */}
          <form
            onSubmit={handleSubmit}
            className="border-t border-[#EAE6F2] bg-white p-4"
          >
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".png,.jpg,.jpeg,.webp,.pdf,.docx,.txt,.csv,.xlsx"
              className="hidden"
              onChange={(e) => {
                if (e.target.files?.length) {
                  handleUploadFiles(e.target.files);
                }
              }}
            />

            {uploadError && (
              <div className="mb-2.5 flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                <span>{uploadError}</span>
                <button
                  type="button"
                  onClick={() => setUploadError(null)}
                  className="font-medium underline"
                >
                  Dismiss
                </button>
              </div>
            )}

            {(attachments.length > 0 || isUploading) && (
              <div className="mb-2.5 flex flex-wrap gap-2">
                {attachments.map((att) => (
                  <div
                    key={att.id}
                    className="flex items-center gap-2 rounded-xl border border-[#EAE6F2] bg-[#F8F7FC] px-2.5 py-1.5 text-xs"
                  >
                    {att.kind === 'image' && att.dataUrl ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={att.dataUrl}
                        alt={att.name}
                        className="h-7 w-7 rounded-md object-cover"
                      />
                    ) : (
                      <FileText className="h-4 w-4 text-[#7628F5]" />
                    )}
                    <div className="max-w-[140px]">
                      <div className="truncate font-medium text-[#17152F]">
                        {att.name}
                      </div>
                      <div className="text-[10px] text-[#85839A]">
                        {(att.size / 1024).toFixed(1)} KB · Ready
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setAttachments((prev) =>
                          prev.filter((a) => a.id !== att.id)
                        )
                      }
                      aria-label={`Remove ${att.name}`}
                      className="rounded-md p-0.5 text-[#85839A] hover:bg-rose-50 hover:text-rose-600"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
                {isUploading && (
                  <div className="flex items-center gap-1.5 rounded-xl border border-[#EAE6F2] bg-[#F1EAFF]/50 px-3 py-1.5 text-xs text-[#7628F5]">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Processing file...
                  </div>
                )}
              </div>
            )}

            <input
              ref={pdfInputRef}
              type="file"
              multiple
              accept=".pdf"
              className="hidden"
              onChange={(e) => {
                if (e.target.files?.length) {
                  handleUploadFiles(e.target.files);
                }
              }}
            />

            {(webSearchMode || deepResearchMode) && (
              <div className="mb-2 flex items-center justify-between rounded-xl border border-[#EAE6F2] bg-[#F1EAFF]/60 px-3 py-1.5 text-xs text-[#7628F5]">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  {deepResearchMode ? (
                    <>
                      <Telescope className="h-3.5 w-3.5" />
                      Deep Research enabled (multi-step web research)
                    </>
                  ) : (
                    <>
                      <Globe className="h-3.5 w-3.5" />
                      Web Search enabled for next message
                    </>
                  )}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setWebSearchMode(false);
                    setDeepResearchMode(false);
                  }}
                  className="font-medium underline"
                >
                  Disable
                </button>
              </div>
            )}

            <div ref={menuRef} className="relative flex items-center gap-2 rounded-2xl border border-[#EAE6F2] bg-[#F8F7FC] px-4 py-2 focus-within:border-[#7628F5] focus-within:bg-white">
              {menuOpen && (
                <div className="absolute bottom-14 left-0 z-30 max-h-80 w-72 overflow-y-auto rounded-2xl border border-[#EAE6F2] bg-white p-2 shadow-xl">
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      fileInputRef.current?.click();
                    }}
                    className="flex w-full items-start gap-3 rounded-xl px-3 py-2 text-left hover:bg-[#F8F7FC]"
                  >
                    <Paperclip className="mt-0.5 h-4 w-4 shrink-0 text-[#7628F5]" />
                    <div>
                      <div className="text-xs font-semibold text-[#17152F]">
                        Add Photos &amp; Files
                      </div>
                      <div className="text-[11px] text-[#85839A]">
                        Upload images or documents
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      setLibraryOpen(true);
                    }}
                    className="flex w-full items-start gap-3 rounded-xl px-3 py-2 text-left hover:bg-[#F8F7FC]"
                  >
                    <FolderOpen className="mt-0.5 h-4 w-4 shrink-0 text-[#7628F5]" />
                    <div>
                      <div className="text-xs font-semibold text-[#17152F]">
                        Add from Library
                      </div>
                      <div className="text-[11px] text-[#85839A]">
                        Reuse previously uploaded files
                      </div>
                    </div>
                  </button>

                  <a
                    href="/image-generator"
                    onClick={() => setMenuOpen(false)}
                    className="flex w-full items-start gap-3 rounded-xl px-3 py-2 text-left hover:bg-[#F8F7FC]"
                  >
                    <ImageIcon className="mt-0.5 h-4 w-4 shrink-0 text-[#7628F5]" />
                    <div>
                      <div className="text-xs font-semibold text-[#17152F]">
                        Create Image
                      </div>
                      <div className="text-[11px] text-[#85839A]">
                        Open AI Image Generator
                      </div>
                    </div>
                  </a>

                  <button
                    type="button"
                    onClick={() => {
                      setWebSearchMode((v) => !v);
                      setMenuOpen(false);
                    }}
                    className="flex w-full items-start gap-3 rounded-xl px-3 py-2 text-left hover:bg-[#F8F7FC]"
                  >
                    <Globe className="mt-0.5 h-4 w-4 shrink-0 text-[#7628F5]" />
                    <div>
                      <div className="text-xs font-semibold text-[#17152F]">
                        Web Search
                      </div>
                      <div className="text-[11px] text-[#85839A]">
                        {webSearchMode ? 'Disable' : 'Enable'} live web search
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      pdfInputRef.current?.click();
                    }}
                    className="flex w-full items-start gap-3 rounded-xl px-3 py-2 text-left hover:bg-[#F8F7FC]"
                  >
                    <FileText className="mt-0.5 h-4 w-4 shrink-0 text-[#7628F5]" />
                    <div>
                      <div className="text-xs font-semibold text-[#17152F]">
                        PDF
                      </div>
                      <div className="text-[11px] text-[#85839A]">
                        Upload &amp; summarize PDFs
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setDeepResearchMode((v) => !v);
                      setWebSearchMode(false);
                      setMenuOpen(false);
                    }}
                    className="flex w-full items-start gap-3 rounded-xl px-3 py-2 text-left hover:bg-[#F8F7FC]"
                  >
                    <Telescope className="mt-0.5 h-4 w-4 shrink-0 text-[#7628F5]" />
                    <div>
                      <div className="text-xs font-semibold text-[#17152F]">
                        Deep Research
                      </div>
                      <div className="text-[11px] text-[#85839A]">
                        {deepResearchMode ? 'Disable' : 'Enable'} multi-step
                        research report
                      </div>
                    </div>
                  </button>

                  <div className="my-1.5 border-t border-[#EAE6F2]" />

                  {[
                    { label: 'Sketch', icon: Brush },
                    { label: 'Thinking', icon: Brain },
                    { label: 'Template Creator', icon: LayoutTemplate },
                    { label: 'Presentations', icon: Presentation },
                  ].map((item) => {
                    const Icon = item.icon;
                    return (
                      <div
                        key={item.label}
                        className="flex items-center justify-between rounded-xl px-3 py-2 opacity-60"
                      >
                        <div className="flex items-center gap-3">
                          <Icon className="h-4 w-4 shrink-0 text-[#85839A]" />
                          <span className="text-xs font-medium text-[#17152F]">
                            {item.label}
                          </span>
                        </div>
                        <span className="rounded-full bg-[#F1EAFF] px-2 py-0.5 text-[10px] font-medium text-[#7628F5]">
                          Coming Soon
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}

              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                disabled={isLoading || isUploading}
                aria-label="Attach or tools menu"
                className="rounded-lg p-1.5 text-[#85839A] hover:bg-[#F1EAFF] hover:text-[#7628F5] disabled:opacity-50"
              >
                <Plus className="h-4 w-4" />
              </button>
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Give your agent a task..."
                disabled={isLoading}
                className="flex-1 bg-transparent text-sm text-[#17152F] placeholder:text-[#85839A] focus:outline-none disabled:opacity-60"
              />
              {isLoading ? (
                <button
                  type="button"
                  onClick={stop}
                  aria-label="Stop generation"
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-[#17152F] text-white hover:opacity-90"
                >
                  <Square className="h-3.5 w-3.5 fill-current" />
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={(!input.trim() && attachments.length === 0) || isUploading}
                  aria-label="Send task"
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-r from-[#7628F5] to-[#9747FF] text-white shadow-xs transition-all hover:brightness-110 disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </form>
        </div>
      </div>

      {libraryOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => setLibraryOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[#EAE6F2] bg-white p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#17152F]">
                File Library
              </h3>
              <button
                type="button"
                onClick={() => setLibraryOpen(false)}
                className="rounded-lg p-1 text-[#85839A] hover:bg-[#F8F7FC]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {libraryFiles.length === 0 ? (
              <p className="py-6 text-center text-xs text-[#85839A]">
                No files uploaded in this session yet.
              </p>
            ) : (
              <div className="max-h-64 space-y-2 overflow-y-auto">
                {libraryFiles.map((file) => (
                  <button
                    key={file.id}
                    type="button"
                    onClick={() => {
                      setAttachments((prev) => [...prev, file]);
                      setLibraryOpen(false);
                    }}
                    className="flex w-full items-center justify-between rounded-xl border border-[#EAE6F2] bg-[#F8F7FC] px-3 py-2 text-left text-xs hover:border-[#7628F5]/40 hover:bg-[#F1EAFF]/40"
                  >
                    <span className="truncate font-medium text-[#17152F]">
                      {file.name}
                    </span>
                    <span className="text-[11px] text-[#7628F5]">Attach</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </MainLayout>
  );
}
