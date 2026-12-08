'use client';

import React, { useState } from 'react';
import {
  Image as ImageIcon,
  Sparkles,
  X,
  Download,
  Maximize2,
  RotateCcw,
  AlertCircle,
} from 'lucide-react';

interface GeneratedImage {
  id: string;
  image: string;
  mimeType: string;
  prompt: string;
  provider: string;
  model: string;
  aspectRatio: string;
}

const MAX_PROMPT_LENGTH = 1000;
const ASPECT_RATIOS = ['1:1', '16:9', '9:16', '4:3', '3:4'];
const IMAGE_COUNTS = [1, 2, 3, 4];

const EXAMPLE_PROMPTS = [
  'A realistic golden retriever puppy.',
  'A futuristic city at sunset.',
  'A luxury modern cafe interior.',
  'A cinematic mountain landscape.',
];

export function ImageGenerator() {
  const [prompt, setPrompt] = useState('');
  const [aspectRatio, setAspectRatio] = useState('1:1');
  const [count, setCount] = useState(1);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [images, setImages] = useState<GeneratedImage[]>([]);
  const [fullscreenImage, setFullscreenImage] = useState<GeneratedImage | null>(
    null
  );

  const handleGenerate = async (overridePrompt?: string) => {
    const finalPrompt = (overridePrompt ?? prompt).trim();
    if (!finalPrompt || isGenerating) return;

    setError(null);
    setIsGenerating(true);

    try {
      const response = await fetch('/api/image-generator', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: finalPrompt,
          model: 'auto',
          aspectRatio,
          count,
        }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        success?: boolean;
        images?: Omit<GeneratedImage, 'id'>[];
        error?: string;
      };

      if (!response.ok || !data.success || !Array.isArray(data.images)) {
        setError(
          data.error || 'Failed to generate images. Please try again.'
        );
        return;
      }

      setImages(
        data.images.map((img) => ({
          ...img,
          id: crypto.randomUUID(),
        }))
      );
    } catch {
      setError('Network error while generating image. Please try again.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDownload = async (item: GeneratedImage) => {
    try {
      const ext = item.mimeType.includes('jpeg') ? 'jpg' : 'png';
      const slug = item.prompt
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '')
        .slice(0, 32);
      const filename = `ai-lab-${slug || 'image'}-${item.id.slice(0, 8)}.${ext}`;

      const res = await fetch(item.image);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch {
      setError('Unable to download the image.');
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white px-6 py-4 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-100 text-violet-600">
            <ImageIcon className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-semibold text-slate-900">
              AI Image Generator
            </h1>
            <p className="text-xs text-slate-500">
              Turn your ideas into beautiful images using AI.
            </p>
          </div>
        </div>

        <span className="rounded-full bg-[#F1EAFF] px-3 py-1 text-xs font-medium text-[#7628F5]">
          {images[0]?.provider
            ? `Provider: ${images[0].provider}`
            : 'Cloudflare AI + FreeLLMAPI Fallback'}
        </span>
      </div>

      {error && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => handleGenerate()}
              disabled={isGenerating || !prompt.trim()}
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

      {/* 2-Column Workspace */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-7">
          {/* Prompt Section */}
          <div className="space-y-3 rounded-2xl border border-[#EAE6F2] bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <label
                htmlFor="image-prompt"
                className="text-xs font-semibold uppercase tracking-wider text-[#85839A]"
              >
                Prompt
              </label>
              <div className="flex items-center gap-3">
                <span className="text-xs text-[#85839A]">
                  {prompt.length} / {MAX_PROMPT_LENGTH}
                </span>
                {prompt.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setPrompt('')}
                    disabled={isGenerating}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#85839A] hover:text-[#17152F] disabled:opacity-50"
                  >
                    <X className="h-3.5 w-3.5" />
                    Clear
                  </button>
                )}
              </div>
            </div>

            <textarea
              id="image-prompt"
              rows={4}
              maxLength={MAX_PROMPT_LENGTH}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              disabled={isGenerating}
              placeholder="Describe the image you want to create..."
              className="w-full resize-none rounded-xl border border-[#EAE6F2] bg-[#F8F7FC] p-3.5 text-sm text-[#17152F] placeholder:text-[#85839A] focus:border-[#7628F5] focus:bg-white focus:outline-none disabled:opacity-60"
            />

            <div className="flex flex-wrap gap-1.5">
              {EXAMPLE_PROMPTS.map((example) => (
                <button
                  key={example}
                  type="button"
                  disabled={isGenerating}
                  onClick={() => setPrompt(example)}
                  className="rounded-full border border-[#EAE6F2] bg-[#F8F7FC] px-3 py-1 text-[11px] font-medium text-[#17152F] transition-colors hover:border-[#7628F5]/40 hover:bg-[#F1EAFF] hover:text-[#7628F5] disabled:opacity-50"
                >
                  {example}
                </button>
              ))}
            </div>
          </div>

          {/* Generation Settings */}
          <div className="grid grid-cols-1 gap-4 rounded-2xl border border-[#EAE6F2] bg-white p-5 shadow-xs sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#85839A]">
                Aspect Ratio
              </label>
              <div className="flex flex-wrap gap-1.5">
                {ASPECT_RATIOS.map((ratio) => (
                  <button
                    key={ratio}
                    type="button"
                    disabled={isGenerating}
                    onClick={() => setAspectRatio(ratio)}
                    className={`rounded-xl px-3 py-1.5 text-xs font-medium transition-colors ${
                      aspectRatio === ratio
                        ? 'bg-[#7628F5] text-white shadow-xs'
                        : 'border border-[#EAE6F2] bg-white text-[#17152F] hover:border-[#7628F5]/40 hover:bg-[#F1EAFF]/50'
                    } disabled:opacity-50`}
                  >
                    {ratio}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#85839A]">
                Number of Images
              </label>
              <div className="flex gap-1.5">
                {IMAGE_COUNTS.map((n) => (
                  <button
                    key={n}
                    type="button"
                    disabled={isGenerating}
                    onClick={() => setCount(n)}
                    className={`flex-1 rounded-xl py-1.5 text-xs font-medium transition-colors ${
                      count === n
                        ? 'bg-[#7628F5] text-white shadow-xs'
                        : 'border border-[#EAE6F2] bg-white text-[#17152F] hover:border-[#7628F5]/40 hover:bg-[#F1EAFF]/50'
                    } disabled:opacity-50`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => handleGenerate()}
            disabled={isGenerating || !prompt.trim()}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#7628F5] to-[#9747FF] px-5 py-3 text-sm font-medium text-white shadow-md shadow-[#7628F5]/20 transition-all hover:brightness-110 disabled:opacity-50"
          >
            <Sparkles className="h-4 w-4" />
            {isGenerating ? 'Generating...' : 'Generate Image'}
          </button>
        </div>

        {/* Right Panel: Gallery / Preview */}
        <div className="lg:col-span-5">
          {isGenerating ? (
            <div
              className={`grid gap-4 ${
                count === 1 ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'
              }`}
            >
              {Array.from({ length: count }).map((_, idx) => (
                <div
                  key={idx}
                  className="flex aspect-square animate-pulse flex-col items-center justify-center rounded-2xl border border-[#EAE6F2] bg-gradient-to-br from-[#F1EAFF]/60 to-white p-6"
                >
                  <div className="h-8 w-8 rounded-full bg-[#7628F5]/20" />
                  <span className="mt-2 text-xs font-medium text-[#7628F5]">
                    Generating {idx + 1} of {count}...
                  </span>
                </div>
              ))}
            </div>
          ) : images.length > 0 ? (
            <div className="space-y-4 rounded-2xl border border-[#EAE6F2] bg-white p-5 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium text-[#17152F]">
                    {images[0].prompt}
                  </p>
                  <p className="text-[11px] text-[#85839A]">
                    {images[0].provider} · {images[0].model}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleGenerate(images[0].prompt)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#EAE6F2] bg-white px-3 py-1.5 text-xs font-medium text-[#17152F] hover:bg-[#F8F7FC]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Regenerate
                </button>
              </div>

              <div
                className={`grid gap-3 ${
                  images.length === 1 ? 'grid-cols-1' : 'grid-cols-2'
                }`}
              >
                {images.map((item) => (
                  <div
                    key={item.id}
                    className="relative overflow-hidden rounded-xl border border-[#EAE6F2] bg-[#F8F7FC]"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.image}
                      alt={item.prompt}
                      className="mx-auto max-h-[380px] w-full object-contain"
                    />
                    <div className="absolute right-2.5 bottom-2.5 flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setFullscreenImage(item)}
                        aria-label="Preview image"
                        className="flex h-8 w-8 items-center justify-center rounded-lg bg-black/60 text-white backdrop-blur-xs hover:bg-black/80"
                      >
                        <Maximize2 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDownload(item)}
                        aria-label="Download image"
                        className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#7628F5] text-white shadow-xs hover:bg-[#9747FF]"
                      >
                        <Download className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="flex h-full min-h-[340px] flex-col items-center justify-center rounded-2xl border border-[#EAE6F2] bg-gradient-to-br from-white via-[#F8F7FC] to-[#F1EAFF]/70 p-8 text-center shadow-xs">
              <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#7628F5] to-[#9747FF] text-white shadow-md shadow-[#7628F5]/20">
                <ImageIcon className="h-7 w-7" />
              </div>
              <p className="text-sm font-medium text-[#17152F]">
                Your generated images will appear here.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Full-Screen Preview */}
      {fullscreenImage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
          onClick={() => setFullscreenImage(null)}
        >
          <div
            className="relative max-h-[90vh] max-w-5xl overflow-hidden rounded-2xl bg-white p-3"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setFullscreenImage(null)}
              aria-label="Close preview"
              className="absolute top-4 right-4 flex h-8 w-8 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80"
            >
              <X className="h-4 w-4" />
            </button>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={fullscreenImage.image}
              alt={fullscreenImage.prompt}
              className="max-h-[82vh] w-auto rounded-xl object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
}
