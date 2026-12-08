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
} from 'lucide-react';
import type { FreeLLMModelInfo } from '@/lib/ai/freellmapi';

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
]);

const QUICK_PROMPTS = [
  'Describe this image in detail.',
  'Extract all visible text from this image.',
  'Explain what is shown in this screenshot or UI.',
  'Identify any errors or issues shown in this image.',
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

export function ImageAnalyzer() {
  const [models, setModels] = useState<FreeLLMModelInfo[]>([]);
  const [modelsLoading, setModelsLoading] = useState(true);
  const [selectedModel, setSelectedModel] = useState('');
  const [imageDataUrl, setImageDataUrl] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string>('');
  const [prompt, setPrompt] = useState('');
  const [analysis, setAnalysis] = useState('');
  const [usedModel, setUsedModel] = useState<string | null>(null);
  const [fallbackUsed, setFallbackUsed] = useState(false);
  const [retryAfter, setRetryAfter] = useState<number | null>(null);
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
          setError(data.error || 'Failed to load vision models.');
          return;
        }
        const visionModels = data.models.filter(isVisionCapableModel);
        setModels(visionModels);
        if (visionModels.length > 0) {
          const preferred =
            visionModels.find((m) => m.id.includes('gemini')) ??
            visionModels[0];
          setSelectedModel(preferred.id);
        }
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

  const handleFile = (file: File) => {
    setError(null);
    if (!ALLOWED_TYPES.has(file.type.toLowerCase())) {
      setError('Unsupported file type. Please upload PNG, JPG, JPEG, or WEBP.');
      return;
    }
    if (file.size > MAX_FILE_SIZE_BYTES) {
      setError('Image is too large. Maximum size is 5 MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImageDataUrl(reader.result);
        setFileName(file.name);
        setAnalysis('');
      }
    };
    reader.onerror = () => {
      setError('Failed to read the selected image file.');
    };
    reader.readAsDataURL(file);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFile(file);
  };

  const handleAnalyze = async () => {
    if (!imageDataUrl || !prompt.trim() || !selectedModel || isAnalyzing) {
      return;
    }

    setError(null);
    setAnalysis('');
    setUsedModel(null);
    setFallbackUsed(false);
    setRetryAfter(null);
    setIsAnalyzing(true);

    try {
      const response = await fetch('/api/image-analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          image: imageDataUrl,
          prompt: prompt.trim(),
          model: selectedModel,
        }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        success?: boolean;
        analysis?: string;
        model?: string;
        fallbackUsed?: boolean;
        retryAfterSeconds?: number;
        error?: string;
      };

      if (!response.ok || !data.success || !data.analysis) {
        if (typeof data.retryAfterSeconds === 'number') {
          setRetryAfter(data.retryAfterSeconds);
        }
        setError(
          data.error ||
            'Failed to analyze image. The selected model may not support vision.'
        );
        return;
      }

      setAnalysis(data.analysis);
      setUsedModel(data.model ?? selectedModel);
      setFallbackUsed(Boolean(data.fallbackUsed));
    } catch {
      setError('Network error while analyzing image. Please try again.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white px-6 py-4 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-100 text-violet-600">
            <ScanSearch className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-semibold text-slate-900">
              AI Image Analyzer
            </h1>
            <p className="text-xs text-slate-500">
              Upload an image or screenshot and ask questions with vision AI
            </p>
          </div>
        </div>

        <div className="relative flex items-center">
          <Sparkles className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-violet-600" />
          <select
            aria-label="Select Vision Model"
            value={selectedModel}
            onChange={(e) => setSelectedModel(e.target.value)}
            disabled={isAnalyzing || modelsLoading || models.length === 0}
            className="appearance-none rounded-xl border border-slate-200 bg-white py-2 pr-8 pl-8 text-xs font-medium text-slate-700 shadow-xs focus:border-violet-500 focus:outline-none disabled:opacity-50"
          >
            {modelsLoading && <option value="">Loading vision models...</option>}
            {!modelsLoading && models.length === 0 && (
              <option value="">No vision models available</option>
            )}
            {models.map((m) => (
              <option key={m.id} value={m.id}>
                {m.id}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-2.5 h-3.5 w-3.5 text-slate-400" />
        </div>
      </div>

      {error && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
          <div className="flex items-center gap-3">
            {retryAfter !== null && (
              <span className="font-medium text-rose-800">
                Cooldown: ~{retryAfter}s
              </span>
            )}
            <button
              type="button"
              onClick={handleAnalyze}
              disabled={isAnalyzing || !imageDataUrl || !prompt.trim()}
              className="rounded-lg bg-rose-600 px-2.5 py-1 font-medium text-white hover:bg-rose-700 disabled:opacity-50"
            >
              Retry
            </button>
            <button
              type="button"
              onClick={() => setError(null)}
              className="font-medium underline hover:text-rose-900"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Upload & Preview */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/jpg,image/webp"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleFile(file);
            }}
          />

          {!imageDataUrl ? (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={`flex min-h-[260px] flex-col items-center justify-center rounded-2xl border-2 border-dashed p-6 text-center transition-colors ${
                isDragging
                  ? 'border-violet-500 bg-violet-50/50'
                  : 'border-slate-200 bg-slate-50/50'
              }`}
            >
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-violet-100 text-violet-600">
                <Upload className="h-6 w-6" />
              </div>
              <p className="text-sm font-semibold text-slate-800">
                Drag and drop an image here
              </p>
              <p className="mt-1 text-xs text-slate-500">
                PNG, JPG, JPEG, or WEBP (max 5 MB)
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
              <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={imageDataUrl}
                  alt={fileName || 'Uploaded preview'}
                  className="mx-auto max-h-[280px] w-auto object-contain"
                />
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-xs text-slate-500">
                  {fileName}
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
                      setImageDataUrl(null);
                      setFileName('');
                      setAnalysis('');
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

          {/* Question Input */}
          <div className="space-y-2.5">
            <textarea
              rows={3}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              disabled={isAnalyzing}
              placeholder="Ask a question about the image..."
              className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50/50 p-3 text-sm text-slate-800 placeholder:text-slate-400 focus:border-violet-400 focus:bg-white focus:outline-none disabled:opacity-60"
            />

            <div className="flex flex-wrap gap-1.5">
              {QUICK_PROMPTS.map((q) => (
                <button
                  key={q}
                  type="button"
                  disabled={isAnalyzing}
                  onClick={() => setPrompt(q)}
                  className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[11px] font-medium text-slate-600 transition-colors hover:border-violet-300 hover:bg-violet-50 hover:text-violet-700 disabled:opacity-50"
                >
                  {q}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleAnalyze}
              disabled={
                isAnalyzing || !imageDataUrl || !prompt.trim() || !selectedModel
              }
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-5 py-2.5 text-sm font-medium text-white shadow-sm transition-all hover:brightness-110 disabled:opacity-50"
            >
              {isAnalyzing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Analyzing Image...
                </>
              ) : (
                <>
                  <ScanSearch className="h-4 w-4" />
                  Analyze Image
                </>
              )}
            </button>
          </div>
        </div>

        {/* Analysis Result */}
        <div className="flex flex-col rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900">
              Analysis Result
            </h2>
            {analysis && usedModel && (
              <span className="rounded-full bg-violet-50 px-2.5 py-0.5 text-[11px] font-medium text-violet-700">
                {usedModel}
                {fallbackUsed ? ' (Fallback)' : ''}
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
                  ? 'Streaming analysis from vision model...'
                  : 'Upload an image and click Analyze Image to see results here.'}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
