'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport, type UIMessage } from 'ai';
import {
  BookOpen,
  Upload,
  FileText,
  Trash2,
  Search,
  Send,
  Square,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Database,
  HardDrive,
} from 'lucide-react';
import { MainLayout } from '@/components/layout/MainLayout';
import type { RagDocument } from '@/lib/rag/types';
import { AIAnswer } from '@/components/rag/AIAnswer';
import { ThinkingIndicator } from '@/components/rag/ThinkingIndicator';
import { SuggestedQuestions } from '@/components/rag/SuggestedQuestions';

interface RagStats {
  totalDocuments: number;
  totalChunks: number;
  completedCount: number;
  processingCount: number;
  storageBytes: number;
}

function formatBytes(bytes: number | null | undefined): string {
  const safe = typeof bytes === 'number' && Number.isFinite(bytes) && bytes >= 0 ? bytes : 0;
  if (safe < 1024) return `${safe} B`;
  if (safe < 1024 * 1024) return `${(safe / 1024).toFixed(1)} KB`;
  return `${(safe / (1024 * 1024)).toFixed(2)} MB`;
}

function getMessageText(message: UIMessage): string {
  return (message.parts ?? [])
    .filter((p): p is { type: 'text'; text: string } => p.type === 'text')
    .map((p) => p.text)
    .join('');
}

export default function KnowledgeBasePage() {
  const [activeTab, setActiveTab] = useState<'documents' | 'chat'>('documents');
  const [documents, setDocuments] = useState<RagDocument[]>([]);
  const [stats, setStats] = useState<RagStats>({
    totalDocuments: 0,
    totalChunks: 0,
    completedCount: 0,
    processingCount: 0,
    storageBytes: 0,
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [selectedDocIds, setSelectedDocIds] = useState<string[]>([]);
  const [chatInput, setChatInput] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadDocuments = useCallback(async () => {
    try {
      const res = await fetch('/api/rag/documents');
      const data = (await res.json()) as {
        success?: boolean;
        documents?: RagDocument[];
        stats?: RagStats;
      };
      if (data.success && data.documents && data.stats) {
        setDocuments(data.documents);
        setStats(data.stats);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch('/api/rag/documents')
      .then((res) => res.json())
      .then(
        (data: {
          success?: boolean;
          documents?: RagDocument[];
          stats?: RagStats;
        }) => {
          if (!active) return;
          if (data.success && data.documents && data.stats) {
            setDocuments(data.documents);
            setStats(data.stats);
          }
        }
      )
      .catch(() => {
        // ignore
      });
    return () => {
      active = false;
    };
  }, []);

  const transport = useMemo(
    () => new DefaultChatTransport({ api: '/api/rag/chat' }),
    []
  );

  const {
    messages,
    setMessages,
    sendMessage,
    stop,
    status,
    error: chatError,
    clearError,
  } = useChat({ transport });

  const isChatLoading = status === 'submitted' || status === 'streaming';

  const handleUpload = async (file: File) => {
    setUploadError(null);
    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch('/api/rag/upload', {
        method: 'POST',
        body: formData,
      });
      const data = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        error?: string;
      };
      if (!res.ok || !data.success) {
        setUploadError(data.error || 'Failed to upload and index document.');
        return;
      }
      await loadDocuments();
    } catch {
      setUploadError('Network error while uploading document.');
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDelete = async (id: string) => {
    await fetch(`/api/rag/documents?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    setSelectedDocIds((prev) => prev.filter((d) => d !== id));
    await loadDocuments();
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = chatInput.trim();
    if (!trimmed || isChatLoading) return;
    if (chatError) clearError();
    sendMessage(
      { text: trimmed },
      { body: { documentIds: selectedDocIds } }
    );
    setChatInput('');
  };

  const filteredDocs = documents.filter((d) =>
    d.filename.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <MainLayout>
      <div className="mx-auto max-w-6xl space-y-5">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/80 bg-white/80 px-6 py-4 shadow-xs backdrop-blur-md">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-100 text-indigo-600">
              <BookOpen className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-semibold text-slate-900">
                Knowledge Base
              </h1>
              <p className="text-xs text-slate-500">
                Upload documents, generate Cloudflare embeddings, and chat with
                your data
              </p>
            </div>
          </div>

          <div className="flex gap-1.5 rounded-xl border border-slate-200/80 bg-white p-1">
            <button
              type="button"
              onClick={() => setActiveTab('documents')}
              className={`rounded-lg px-4 py-1.5 text-xs font-medium transition-colors ${
                activeTab === 'documents'
                  ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white'
                  : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              Documents
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('chat')}
              className={`rounded-lg px-4 py-1.5 text-xs font-medium transition-colors ${
                activeTab === 'chat'
                  ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white'
                  : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              RAG Chat
            </button>
          </div>
        </div>

        {activeTab === 'documents' ? (
          <div className="space-y-5">
            {/* Stats */}
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <div className="rounded-2xl border border-white/80 bg-white/80 p-4 shadow-xs">
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <FileText className="h-3.5 w-3.5 text-indigo-600" />
                  Total Documents
                </div>
                <div className="mt-1 text-xl font-bold text-slate-900">
                  {stats.totalDocuments}
                </div>
              </div>
              <div className="rounded-2xl border border-white/80 bg-white/80 p-4 shadow-xs">
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <Database className="h-3.5 w-3.5 text-violet-600" />
                  Total Chunks
                </div>
                <div className="mt-1 text-xl font-bold text-slate-900">
                  {stats.totalChunks}
                </div>
              </div>
              <div className="rounded-2xl border border-white/80 bg-white/80 p-4 shadow-xs">
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                  Processed
                </div>
                <div className="mt-1 text-xl font-bold text-slate-900">
                  {stats.completedCount}
                </div>
              </div>
              <div className="rounded-2xl border border-white/80 bg-white/80 p-4 shadow-xs">
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <HardDrive className="h-3.5 w-3.5 text-sky-600" />
                  Storage Used
                </div>
                <div className="mt-1 text-xl font-bold text-slate-900">
                  {formatBytes(stats.storageBytes)}
                </div>
              </div>
            </div>

            {uploadError && (
              <div className="flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
                <span className="flex items-center gap-2">
                  <AlertCircle className="h-4 w-4" />
                  {uploadError}
                </span>
                <button
                  type="button"
                  onClick={() => setUploadError(null)}
                  className="underline"
                >
                  Dismiss
                </button>
              </div>
            )}

            {/* Upload */}
            <div className="rounded-2xl border border-white/80 bg-white/80 p-6 text-center shadow-xs backdrop-blur-md">
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.docx,.txt,.md"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleUpload(file);
                }}
              />
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-600">
                {isUploading ? (
                  <Loader2 className="h-6 w-6 animate-spin" />
                ) : (
                  <Upload className="h-6 w-6" />
                )}
              </div>
              <p className="text-sm font-semibold text-slate-900">
                {isUploading
                  ? 'Extracting text, chunking & generating embeddings...'
                  : 'Upload a document to your Knowledge Base'}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Supports PDF, DOCX, TXT, and Markdown (max 10 MB)
              </p>
              <button
                type="button"
                disabled={isUploading}
                onClick={() => fileInputRef.current?.click()}
                className="mt-4 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-2 text-xs font-medium text-white shadow-xs hover:brightness-110 disabled:opacity-50"
              >
                Browse Document
              </button>
            </div>

            {/* Document List */}
            <div className="space-y-3 rounded-2xl border border-white/80 bg-white/80 p-5 shadow-xs backdrop-blur-md">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-slate-900">
                  Uploaded Documents
                </h2>
                <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-1.5">
                  <Search className="h-3.5 w-3.5 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search documents..."
                    className="text-xs text-slate-700 focus:outline-none"
                  />
                </div>
              </div>

              {filteredDocs.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500">
                  No documents uploaded yet.
                </p>
              ) : (
                <div className="space-y-2">
                  {filteredDocs.map((doc) => (
                    <div
                      key={doc.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-100 bg-white px-4 py-3 text-xs"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <FileText className="h-4 w-4 shrink-0 text-indigo-600" />
                        <div className="min-w-0">
                          <div className="truncate font-semibold text-slate-900">
                            {doc.filename}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {doc.fileType} · {formatBytes(doc.fileSize)} ·{' '}
                            {doc.totalChunks} chunks
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                            doc.status === 'Completed'
                              ? 'bg-emerald-50 text-emerald-700'
                              : doc.status === 'Failed'
                                ? 'bg-rose-50 text-rose-700'
                                : 'bg-indigo-50 text-indigo-700'
                          }`}
                        >
                          {doc.status}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleDelete(doc.id)}
                          aria-label={`Delete ${doc.filename}`}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : (
          /* RAG Chat Tab */
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="space-y-3 rounded-2xl border border-white/80 bg-white/80 p-4 shadow-xs lg:col-span-4">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Filter Documents
                </h2>
                <button
                  type="button"
                  onClick={() => setSelectedDocIds([])}
                  className="text-[11px] font-medium text-indigo-600 hover:underline"
                >
                  All ({documents.length})
                </button>
              </div>
              <div className="space-y-1.5">
                {documents.map((doc) => {
                  const checked = selectedDocIds.includes(doc.id);
                  return (
                    <label
                      key={doc.id}
                      className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-100 bg-white px-3 py-2 text-xs"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setSelectedDocIds((prev) =>
                            checked
                              ? prev.filter((id) => id !== doc.id)
                              : [...prev, doc.id]
                          )
                        }
                        className="accent-indigo-600"
                      />
                      <span className="truncate font-medium text-slate-800">
                        {doc.filename}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="flex h-[520px] flex-col overflow-hidden rounded-2xl border border-white/80 bg-white/85 shadow-xs lg:col-span-8">
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
                <span className="text-xs font-semibold text-slate-800">
                  RAG Chat
                </span>
                <button
                  type="button"
                  onClick={() => setMessages([])}
                  className="text-xs text-slate-500 hover:text-slate-800"
                >
                  Clear Chat
                </button>
              </div>

              {chatError && (
                <div className="mx-4 mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {chatError.message}
                </div>
              )}

              <div className="flex-1 space-y-4 overflow-y-auto p-5">
                {messages.length === 0 ? (
                  <SuggestedQuestions
                    selectedCount={selectedDocIds.length}
                    totalCount={documents.length}
                    onSelectQuestion={(q) => {
                      setChatInput(q);
                      void sendMessage(
                        { text: q },
                        {
                          body: {
                            documentIds:
                              selectedDocIds.length > 0
                                ? selectedDocIds
                                : undefined,
                          },
                        }
                      );
                    }}
                  />
                ) : (
                  <>
                    {messages.map((m, idx) => {
                      const text = getMessageText(m);
                      const isLastAssistant =
                        m.role === 'assistant' && idx === messages.length - 1;
                      if (m.role === 'user') {
                        return (
                          <div key={m.id} className="flex justify-end">
                            <div className="max-w-[82%] rounded-2xl bg-gradient-to-r from-[#7C3AED] to-indigo-600 px-4 py-2.5 text-sm text-white shadow-xs">
                              {text}
                            </div>
                          </div>
                        );
                      }
                      return (
                        <div key={m.id} className="flex justify-start">
                          <AIAnswer
                            content={text}
                            isStreaming={isLastAssistant && isChatLoading}
                            onRegenerate={
                              isLastAssistant && !isChatLoading
                                ? () => {
                                    const lastUser = [...messages]
                                      .reverse()
                                      .find((msg) => msg.role === 'user');
                                    if (lastUser) {
                                      void sendMessage(
                                        { text: getMessageText(lastUser) },
                                        {
                                          body: {
                                            documentIds:
                                              selectedDocIds.length > 0
                                                ? selectedDocIds
                                                : undefined,
                                          },
                                        }
                                      );
                                    }
                                  }
                                : undefined
                            }
                          />
                        </div>
                      );
                    })}
                    {isChatLoading &&
                      messages[messages.length - 1]?.role === 'user' && (
                        <ThinkingIndicator />
                      )}
                  </>
                )}
              </div>

              <form
                onSubmit={handleSendChat}
                className="flex items-center gap-2 border-t border-slate-100 p-3"
              >
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Ask about your documents..."
                  disabled={isChatLoading}
                  className="flex-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
                {isChatLoading ? (
                  <button
                    type="button"
                    onClick={stop}
                    className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-800 text-white"
                  >
                    <Square className="h-3.5 w-3.5 fill-current" />
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={!chatInput.trim()}
                    className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white disabled:opacity-50"
                  >
                    <Send className="h-4 w-4" />
                  </button>
                )}
              </form>
            </div>
          </div>
        )}
      </div>
    </MainLayout>
  );
}
