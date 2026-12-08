'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  ScanSearch,
  Upload,
  X,
  Sparkles,
  AlertCircle,
  ChevronDown,
  Loader2,
  FileText,
} from 'lucide-react';
import type { FreeLLMModelInfo } from '@/lib/ai/freellmapi';

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB
const IMAGE_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
]);

const IMAGE_ACTIONS = [
  { label: 'Analyze Image', prompt: 'Analyze this image in detail.' },
  { label: 'Describe Image', prompt: 'Describe what is shown in this image.' },
  {
    label: 'Extract Text (OCR)',
    prompt: 'Extract all visible text from this image accurately.',
  },
  {
    label: 'Identify Objects',
    prompt: 'List and identify the main objects visible in this image.',
  },
  {
    label: 'Screenshot Analysis',
    prompt: 'Explain what is shown in this screenshot, including any UI or errors.',
  },
];

const PDF_ACTIONS = [
  { label: 'Summarize PDF', prompt: 'Provide a clear summary of this PDF document.' },
  { label: 'Extract Text', prompt: 'Extract the main text content from this PDF.' },
  {
    label: 'Extract Key Points',
    prompt: 'List the key points and takeaways from this PDF as bullet points.',
  },
  {
    label: 'Explain Document',
    prompt: 'Explain this document in simple, easy-to-understand terms.',
  },
  {
    label: 'Ask Questions',
    prompt: 'What are the main findings or conclusions in this document?',
  },
];

function isVisionCapableModel(model: FreeLLMModelInfo): boolean {
  const id = model.id.toLowerCase();
  if (id === 'auto' || id === 'fusion') return false;
  return (
    id.includes('gemini') ||
    id.includes('gpt-4o') ||
    id.includes('claude-') ||
    id.includes('vision') ||
    id.includes('-vl')
  );
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function renderInlineMarkdown(text: string): React.ReactNode[] {
  const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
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
    return token;
  });
}

function AnalysisMarkdown({ content }: { content: string }) {
  const lines = content.split('\n');
  return (
    <div className="space-y-1.5 text-sm leading-relaxed text-slate-700">
      {lines.map((line, idx) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={idx} className="h-1.5" />;

        if (trimmed.startsWith('### ')) {
          return (
            <h4 key={idx} className="pt-1 text-sm font-semibold text-slate-900">
              {renderInlineMarkdown(trimmed.slice(4))}
            </h4>
          );
        }
        if (trimmed.startsWith('## ')) {
          return (
            <h3
              key={idx}
              className="pt-1 text-base font-semibold text-slate-900"
            >
              {renderInlineMarkdown(trimmed.slice(3))}
            </h3>
          );
        }
        if (trimmed.startsWith('# ')) {
          return (
            <h2 key={idx} className="pt-1 text-lg font-bold text-slate-900">
              {renderInlineMarkdown(trimmed.slice(2))}
            </h2>
          );
        }
        if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
          return (
            <div key={idx} className="flex items-start gap-2 pl-2">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-violet-500" />
              <span>{renderInlineMarkdown(trimmed.slice(2))}</span>
            </div>
          );
        }
        const orderedMatch = trimmed.match(/^(\d+)\.\s+(.*)$/);
        if (orderedMatch) {
          return (
            <div key={idx} className="flex items-start gap-2 pl-2">
              <span className="font-semibold text-violet-600">
                {orderedMatch[1]}.
              </span>
              <span>{renderInlineMarkdown(orderedMatch[2])}</span>
            </div>
          );
        }

        return <p key={idx}>{renderInlineMarkdown(line)}</p>;
      })}
    </div>
  );
}

export function AIAnalyzer() {
  const [allModels, setAllModels] = useState<FreeLLMModelInfo[]>([]);
  const [modelsLoading, setModelsLoading] = useState(true);
  const [selectedModel, setSelectedModel] = useState('auto');
  const [fileDataUrl, setFileDataUrl] = useState<string | null>(null);
  const [fileKind, setFileKind] = useState<'image' | 'pdf' | null>(null);
  const [fileName, setFileName] = useState('');
  const [fileSize, setFileSize] = useState(0);
  const [prompt, setPrompt] = useState('');
  const [analysis, setAnalysis] = useState('');
  const [usedModel, setUsedModel] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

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
          setError(data.error || 'Failed to load FreeLLMAPI models.');
          return;
        }
        setAllModels(data.models);
      })
      .catch(() => {
        if (active) setError('Unable to reach FreeLLMAPI models.');
      })
      .finally(() => {
        if (active) setModelsLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const availableModels =
    fileKind === 'image'
      ? allModels.filter(isVisionCapableModel)
      : allModels;

  const effectiveModel = availableModels.some((m) => m.id === selectedModel)
    ? selectedModel
    : fileKind === 'image'
      ? (availableModels.find((m) => m.id.includes('gemini'))?.id ??
        availableModels[0]?.id ??
        '')
      : (availableModels[0]?.id ?? '');

  const handleFile = (file: File) => {
    setError(null);
    const mime = file.type.toLowerCase();
    const isImage = IMAGE_TYPES.has(mime);
    const isPdf = mime === 'application/pdf';

    if (!isImage && !isPdf) {
      setError(
        'Unsupported file type. Please upload PNG, JPG, JPEG, WEBP, or PDF.'
      );
      return;
    }
    if (file.size > MAX_FILE_SIZE_BYTES) {
      setError('File is too large. Maximum size is 10 MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setFileDataUrl(reader.result);
        setFileKind(isImage ? 'image' : 'pdf');
        setFileName(file.name);
        setFileSize(file.size);
        setAnalysis('');
        setUsedModel(null);
      }
    };
    reader.onerror = () => {
      setError('Failed to read the selected file.');
    };
    reader.readAsDataURL(file);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFile(file);
  };

  const handleAnalyze = async (overridePrompt?: string) => {
    const finalPrompt = (overridePrompt ?? prompt).trim();
    if (!fileDataUrl || !fileKind || !finalPrompt || !effectiveModel || isAnalyzing) {
      return;
    }

    setError(null);
    setAnalysis('');
    setUsedModel(null);
    setIsAnalyzing(true);

    try {
      const endpoint =
        fileKind === 'image' ? '/api/image-analyze' : '/api/ai-analyzer/pdf';
      const bodyPayload =
        fileKind === 'image'
          ? { image: fileDataUrl, prompt: finalPrompt, model: effectiveModel }
          : { pdf: fileDataUrl, prompt: finalPrompt, model: effectiveModel };

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bodyPayload),
      });

      const data = (await response.json().catch(() => ({}))) as {
        success?: boolean;
        analysis?: string;
        model?: string;
        error?: string;
      };

      if (!response.ok || !data.success || !data.analysis) {
        setError(data.error || 'Failed to analyze file. Please try again.');
        return;
      }

      setAnalysis(data.analysis);
      setUsedModel(data.model ?? selectedModel);
    } catch {
      setError('Network error while analyzing file. Please try again.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const actions = fileKind === 'pdf' ? PDF_ACTIONS : IMAGE_ACTIONS;

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white px-6 py-4 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-100 text-violet-600">
            <ScanSearch className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-semibold text-slate-900">AI Analyzer</h1>
            <p className="text-xs text-slate-500">
              Analyze images and PDF documents using AI.
            </p>
          </div>
        </div>

        <div className="relative flex items-center">
          <Sparkles className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-violet-600" />
          <select
            aria-label="Select AI Model"
            value={effectiveModel}
            onChange={(e) => setSelectedModel(e.target.value)}
            disabled={
              isAnalyzing || modelsLoading || availableModels.length === 0
            }
            className="appearance-none rounded-xl border border-slate-200 bg-white py-2 pr-8 pl-8 text-xs font-medium text-slate-700 shadow-xs focus:border-violet-500 focus:outline-none disabled:opacity-50"
          >
            {modelsLoading && <option value="">Loading models...</option>}
            {!modelsLoading && availableModels.length === 0 && (
              <option value="">No compatible models</option>
            )}
            {availableModels.map((m) => (
              <option key={m.id} value={m.id}>
                {m.id}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-2.5 h-3.5 w-3.5 text-slate-400" />
        </div>
      </div>

      {error && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => setError(null)}
            className="font-medium underline hover:text-rose-900"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Main Workspace */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/jpg,image/webp,application/pdf"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleFile(file);
            }}
          />

          {!fileDataUrl ? (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={`flex min-h-[250px] flex-col items-center justify-center rounded-2xl border-2 border-dashed p-6 text-center transition-colors ${
                isDragging
                  ? 'border-violet-500 bg-violet-50/50'
                  : 'border-slate-200 bg-slate-50/50'
              }`}
            >
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-violet-100 text-violet-600">
                <Upload className="h-6 w-6" />
              </div>
              <p className="text-sm font-semibold text-slate-800">
                Drag and drop an image or PDF here
              </p>
              <p className="mt-1 text-xs text-slate-500">
                PNG, JPG, JPEG, WEBP, or PDF (max 10 MB)
              </p>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="mt-4 rounded-xl bg-violet-600 px-4 py-2 text-xs font-medium text-white shadow-xs transition-colors hover:bg-violet-700"
              >
                Browse Files
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {fileKind === 'image' ? (
                <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={fileDataUrl}
                    alt={fileName}
                    className="mx-auto max-h-[260px] w-auto object-contain"
                  />
                </div>
              ) : (
                <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-600">
                    <FileText className="h-6 w-6" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900">
                      {fileName}
                    </p>
                    <p className="text-xs text-slate-500">
                      PDF Document · {formatBytes(fileSize)}
                    </p>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-xs text-slate-500">
                  {fileName} ({formatBytes(fileSize)})
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={isAnalyzing}
                    onClick={() => fileInputRef.current?.click()}
                    className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                  >
                    Replace
                  </button>
                  <button
                    type="button"
                    disabled={isAnalyzing}
                    onClick={() => {
                      setFileDataUrl(null);
                      setFileKind(null);
                      setFileName('');
                      setFileSize(0);
                      setAnalysis('');
                      setUsedModel(null);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                  >
                    <X className="h-3.5 w-3.5" />
                    Remove
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Dynamic Quick Actions */}
          {fileKind && (
            <div className="flex flex-wrap gap-1.5">
              {actions.map((act) => (
                <button
                  key={act.label}
                  type="button"
                  disabled={isAnalyzing}
                  onClick={() => {
                    setPrompt(act.prompt);
                    handleAnalyze(act.prompt);
                  }}
                  className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[11px] font-medium text-slate-700 transition-colors hover:border-violet-300 hover:bg-violet-50 hover:text-violet-700 disabled:opacity-50"
                >
                  {act.label}
                </button>
              ))}
            </div>
          )}

          {/* Question / Follow-up Input */}
          <div className="space-y-2.5">
            <textarea
              rows={3}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              disabled={isAnalyzing}
              placeholder={
                fileKind === 'pdf'
                  ? 'Ask a question about this PDF...'
                  : 'Ask a question about this image...'
              }
              className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50/50 p-3 text-sm text-slate-800 placeholder:text-slate-400 focus:border-violet-400 focus:bg-white focus:outline-none disabled:opacity-60"
            />

            <button
              type="button"
              onClick={() => handleAnalyze()}
              disabled={
                isAnalyzing || !fileDataUrl || !prompt.trim() || !effectiveModel
              }
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-5 py-2.5 text-sm font-medium text-white shadow-sm transition-all hover:brightness-110 disabled:opacity-50"
            >
              {isAnalyzing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Analyzing...
                </>
              ) : (
                <>
                  <ScanSearch className="h-4 w-4" />
                  Analyze {fileKind === 'pdf' ? 'PDF' : 'File'}
                </>
              )}
            </button>
          </div>
        </div>

        {/* Results Panel */}
        <div className="flex flex-col rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900">
              Analysis Result
            </h2>
            {analysis && usedModel && (
              <span className="rounded-full bg-violet-50 px-2.5 py-0.5 text-[11px] font-medium text-violet-700">
                {usedModel}
              </span>
            )}
          </div>
          {analysis ? (
            <div className="flex-1 overflow-y-auto rounded-xl border border-slate-100 bg-slate-50/60 p-4">
              <AnalysisMarkdown content={analysis} />
            </div>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/40 p-6 text-center">
              <Sparkles className="mb-2 h-6 w-6 text-violet-400" />
              <p className="text-xs text-slate-500">
                {isAnalyzing
                  ? 'Analyzing your file with AI...'
                  : 'Upload an image or PDF and choose an analysis option.'}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
