'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Mic,
  Square,
  Copy,
  Check,
  Trash2,
  AlertCircle,
  Globe,
  Upload,
  FileAudio,
  Loader2,
  X,
  Volume2,
  Play,
  Pause,
  Download,
} from 'lucide-react';

type RecordingStatus =
  | 'Ready'
  | 'Listening'
  | 'Processing'
  | 'Completed'
  | 'Error';

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      [index: number]: {
        transcript: string;
      };
    };
  };
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

const LANGUAGES = [
  { code: 'en-US', label: 'English (US)' },
  { code: 'en-GB', label: 'English (UK)' },
  { code: 'en-IN', label: 'English (India)' },
  { code: 'es-ES', label: 'Spanish' },
  { code: 'fr-FR', label: 'French' },
  { code: 'de-DE', label: 'German' },
];

export function VoiceAssistant() {
  const [isSupported] = useState(() => {
    if (typeof window === 'undefined') return true;
    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionConstructor;
      webkitSpeechRecognition?: SpeechRecognitionConstructor;
    };
    return Boolean(win.SpeechRecognition || win.webkitSpeechRecognition);
  });

  const [activeTab, setActiveTab] = useState<'record' | 'upload' | 'tts'>(
    'record'
  );
  const [status, setStatus] = useState<RecordingStatus>('Ready');
  const [language, setLanguage] = useState('en-US');
  const [transcript, setTranscript] = useState('');
  const [interimText, setInterimText] = useState('');
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [audioDuration, setAudioDuration] = useState<number | null>(null);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [ttsText, setTtsText] = useState('');
  const [ttsVoice, setTtsVoice] = useState('alloy');
  const [ttsSpeed, setTtsSpeed] = useState(1.0);
  const [isGeneratingTts, setIsGeneratingTts] = useState(false);
  const [ttsAudioUrl, setTtsAudioUrl] = useState<string | null>(null);
  const [ttsDuration, setTtsDuration] = useState<number | null>(null);
  const [isPlayingTts, setIsPlayingTts] = useState(false);
  const ttsAudioRef = useRef<HTMLAudioElement>(null);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const isListeningRef = useRef(false);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.abort();
        recognitionRef.current = null;
      }
      isListeningRef.current = false;
    };
  }, []);

  const handleStart = () => {
    if (isListeningRef.current) return;

    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionConstructor;
      webkitSpeechRecognition?: SpeechRecognitionConstructor;
    };
    const SpeechRecognitionAPI =
      win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRecognitionAPI) {
      setStatus('Error');
      setError(
        'Speech recognition is not supported in this browser. Please use Chrome or Edge.'
      );
      return;
    }

    setError(null);
    setInterimText('');

    const recognition = new SpeechRecognitionAPI();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = language;

    recognition.onstart = () => {
      isListeningRef.current = true;
      setStatus('Listening');
    };

    recognition.onresult = (event: SpeechRecognitionEventLike) => {
      let finalChunk = '';
      let interimChunk = '';

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        const text = result[0]?.transcript ?? '';
        if (result.isFinal) {
          finalChunk += text;
        } else {
          interimChunk += text;
        }
      }

      if (finalChunk) {
        setTranscript((prev) => {
          const separator = prev && !prev.endsWith(' ') ? ' ' : '';
          return `${prev}${separator}${finalChunk.trim()}`;
        });
      }
      setInterimText(interimChunk);
    };

    recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
      isListeningRef.current = false;
      setInterimText('');
      setStatus('Error');

      if (
        event.error === 'not-allowed' ||
        event.error === 'service-not-allowed'
      ) {
        setError(
          'Microphone permission was denied. Please allow microphone access in your browser settings.'
        );
      } else if (event.error === 'no-speech') {
        setError('No speech was detected. Please try speaking again.');
      } else if (event.error === 'audio-capture') {
        setError('No microphone was found. Please check your audio device.');
      } else {
        setError(`Speech recognition error: ${event.error}`);
      }
    };

    recognition.onend = () => {
      isListeningRef.current = false;
      setInterimText('');
      setStatus((prev) => (prev === 'Error' ? 'Error' : 'Completed'));
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {
      isListeningRef.current = false;
      setStatus('Error');
      setError('Could not start speech recognition. Please try again.');
    }
  };

  const handleStop = () => {
    if (!recognitionRef.current || !isListeningRef.current) return;
    setStatus('Processing');
    recognitionRef.current.stop();
  };

  const handleClear = () => {
    setTranscript('');
    setInterimText('');
    setError(null);
    if (!isListeningRef.current) {
      setStatus('Ready');
    }
  };

  const handleCopy = async () => {
    const fullText = [transcript, interimText].filter(Boolean).join(' ').trim();
    if (!fullText) return;
    await navigator.clipboard.writeText(fullText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const handleAudioFile = (file: File) => {
    setError(null);
    const extOk = ['.mp3', '.wav', '.m4a', '.webm', '.ogg'].some((ext) =>
      file.name.toLowerCase().endsWith(ext)
    );
    if (!extOk && !file.type.startsWith('audio/')) {
      setError(
        'Unsupported audio format. Please upload MP3, WAV, M4A, WebM, or OGG.'
      );
      return;
    }
    if (file.size > 25 * 1024 * 1024) {
      setError('Audio file is too large. Maximum size is 25 MB.');
      return;
    }
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    setAudioFile(file);
    setAudioUrl(URL.createObjectURL(file));
    setAudioDuration(null);
  };

  const handleRemoveAudio = () => {
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    setAudioFile(null);
    setAudioUrl(null);
    setAudioDuration(null);
  };

  const handleTranscribeAudio = async () => {
    if (!audioFile || isTranscribing) return;
    setError(null);
    setStatus('Processing');
    setIsTranscribing(true);

    try {
      const formData = new FormData();
      formData.append('file', audioFile);
      formData.append('language', language);

      const response = await fetch('/api/voice-assistant/transcribe', {
        method: 'POST',
        body: formData,
      });

      const data = (await response.json().catch(() => ({}))) as {
        success?: boolean;
        text?: string;
        error?: string;
      };

      if (!response.ok || !data.success || !data.text) {
        setStatus('Error');
        setError(data.error || 'Failed to transcribe audio file.');
        return;
      }

      setTranscript(data.text);
      setInterimText('');
      setStatus('Completed');
    } catch {
      setStatus('Error');
      setError('Network error while transcribing audio.');
    } finally {
      setIsTranscribing(false);
    }
  };

  const handleGenerateTts = async () => {
    const trimmed = ttsText.trim();
    if (!trimmed || isGeneratingTts) return;
    setError(null);
    setStatus('Processing');
    setIsGeneratingTts(true);

    try {
      const response = await fetch('/api/voice-assistant/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: trimmed,
          voice: ttsVoice,
          speed: ttsSpeed,
        }),
      });

      if (!response.ok) {
        const errData = (await response.json().catch(() => ({}))) as {
          error?: string;
        };
        setStatus('Error');
        setError(errData.error || 'Failed to generate speech.');
        return;
      }

      const blob = await response.blob();
      if (ttsAudioUrl) URL.revokeObjectURL(ttsAudioUrl);
      const url = URL.createObjectURL(blob);
      setTtsAudioUrl(url);
      setTtsDuration(null);
      setIsPlayingTts(false);
      setStatus('Completed');
    } catch {
      setStatus('Error');
      setError('Network error while generating speech.');
    } finally {
      setIsGeneratingTts(false);
    }
  };

  const handleToggleTtsPlay = () => {
    const el = ttsAudioRef.current;
    if (!el) return;
    if (el.paused) {
      el.play();
      setIsPlayingTts(true);
    } else {
      el.pause();
      setIsPlayingTts(false);
    }
  };

  const handleStopTts = () => {
    const el = ttsAudioRef.current;
    if (!el) return;
    el.pause();
    el.currentTime = 0;
    setIsPlayingTts(false);
  };

  const isListening = status === 'Listening';
  const displayValue = interimText
    ? `${transcript}${transcript ? ' ' : ''}${interimText}`
    : transcript;

  const statusColors: Record<RecordingStatus, string> = {
    Ready: 'bg-slate-100 text-slate-700',
    Listening: 'bg-violet-100 text-violet-700',
    Processing: 'bg-amber-100 text-amber-700',
    Completed: 'bg-emerald-100 text-emerald-700',
    Error: 'bg-rose-100 text-rose-700',
  };

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white px-6 py-4 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-100 text-violet-600">
            <Mic className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-semibold text-slate-900">
              AI Voice Assistant
            </h1>
            <p className="text-xs text-slate-500">
              Speech-to-Text live transcription using Web Speech API
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs">
            <Globe className="h-3.5 w-3.5 text-slate-400" />
            <select
              aria-label="Recognition Language"
              value={language}
              disabled={isListening}
              onChange={(e) => setLanguage(e.target.value)}
              className="bg-transparent font-medium text-slate-700 focus:outline-none disabled:opacity-50"
            >
              {LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.label}
                </option>
              ))}
            </select>
          </div>

          <span
            className={`rounded-full px-3 py-1 text-xs font-medium ${statusColors[status]}`}
          >
            {status}
          </span>
        </div>
      </div>

      {!isSupported && (
        <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>
            Your browser does not support the Web Speech API. Please use Google
            Chrome or Microsoft Edge for Speech-to-Text.
          </span>
        </div>
      )}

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

      {/* Mode Tabs */}
      <div className="flex gap-2 rounded-2xl border border-slate-200/80 bg-white p-1.5 shadow-xs">
        <button
          type="button"
          onClick={() => setActiveTab('record')}
          className={`flex-1 rounded-xl py-2 text-xs font-medium transition-colors ${
            activeTab === 'record'
              ? 'bg-violet-600 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          Live Microphone
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('upload')}
          className={`flex-1 rounded-xl py-2 text-xs font-medium transition-colors ${
            activeTab === 'upload'
              ? 'bg-violet-600 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          Upload Audio
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('tts')}
          className={`flex-1 rounded-xl py-2 text-xs font-medium transition-colors ${
            activeTab === 'tts'
              ? 'bg-violet-600 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          Text-to-Speech
        </button>
      </div>

      {activeTab === 'record' ? (
        /* Microphone Control Card */
        <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200/80 bg-gradient-to-br from-violet-50/50 via-white to-white p-8 text-center shadow-xs">
        <button
          type="button"
          onClick={isListening ? handleStop : handleStart}
          disabled={!isSupported}
          aria-label={isListening ? 'Stop Recording' : 'Start Recording'}
          className={`relative flex h-20 w-20 items-center justify-center rounded-full text-white shadow-lg transition-all disabled:opacity-50 ${
            isListening
              ? 'bg-rose-600 shadow-rose-500/30 hover:bg-rose-700'
              : 'bg-gradient-to-r from-violet-600 to-indigo-600 shadow-violet-500/30 hover:brightness-110'
          }`}
        >
          {isListening && (
            <span className="absolute inset-0 animate-ping rounded-full bg-rose-400 opacity-40" />
          )}
          {isListening ? (
            <Square className="relative h-7 w-7 fill-current" />
          ) : (
            <Mic className="relative h-8 w-8" />
          )}
        </button>

        <p className="mt-4 text-sm font-medium text-slate-800">
          {isListening
            ? 'Listening... Speak into your microphone'
            : 'Click the microphone to start speaking'}
        </p>

        <div className="mt-4 flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleStart}
            disabled={!isSupported || isListening}
            className="rounded-xl bg-violet-600 px-4 py-2 text-xs font-medium text-white shadow-xs transition-colors hover:bg-violet-700 disabled:opacity-50"
          >
            Start Recording
          </button>
          <button
            type="button"
            onClick={handleStop}
            disabled={!isListening}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50"
          >
            Stop Recording
          </button>
        </div>
      </div>
      ) : (
        /* Upload Audio Card */
        <div className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
          <input
            ref={fileInputRef}
            type="file"
            accept=".mp3,.wav,.m4a,.webm,.ogg,audio/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleAudioFile(file);
            }}
          />

          {!audioFile ? (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                const file = e.dataTransfer.files?.[0];
                if (file) handleAudioFile(file);
              }}
              className={`flex min-h-[180px] flex-col items-center justify-center rounded-2xl border-2 border-dashed p-6 text-center transition-colors ${
                isDragging
                  ? 'border-violet-500 bg-violet-50/50'
                  : 'border-slate-200 bg-slate-50/50'
              }`}
            >
              <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-violet-100 text-violet-600">
                <Upload className="h-5 w-5" />
              </div>
              <p className="text-sm font-semibold text-slate-800">
                Drag and drop an audio file here
              </p>
              <p className="mt-1 text-xs text-slate-500">
                MP3, WAV, M4A, WebM, or OGG (max 25 MB)
              </p>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="mt-4 rounded-xl bg-violet-600 px-4 py-2 text-xs font-medium text-white hover:bg-violet-700"
              >
                Browse Audio
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-100 text-violet-600">
                    <FileAudio className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900">
                      {audioFile.name}
                    </p>
                    <p className="text-xs text-slate-500">
                      {(audioFile.size / (1024 * 1024)).toFixed(2)} MB
                      {audioDuration !== null
                        ? ` · ${Math.round(audioDuration)}s`
                        : ''}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={isTranscribing}
                    onClick={() => fileInputRef.current?.click()}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                  >
                    Replace
                  </button>
                  <button
                    type="button"
                    disabled={isTranscribing}
                    onClick={handleRemoveAudio}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                  >
                    <X className="h-3.5 w-3.5" />
                    Remove
                  </button>
                </div>
              </div>

              {audioUrl && (
                <audio
                  controls
                  src={audioUrl}
                  onLoadedMetadata={(e) =>
                    setAudioDuration(e.currentTarget.duration)
                  }
                  className="w-full"
                />
              )}

              <button
                type="button"
                onClick={handleTranscribeAudio}
                disabled={isTranscribing}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-5 py-2.5 text-sm font-medium text-white shadow-sm transition-all hover:brightness-110 disabled:opacity-50"
              >
                {isTranscribing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Transcribing Audio...
                  </>
                ) : (
                  'Transcribe Audio'
                )}
              </button>
            </div>
          )}
        </div>
      )}

      {activeTab === 'tts' && (
        <div className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">
              Text-to-Speech
            </h2>
            {transcript.trim() && (
              <button
                type="button"
                onClick={() => setTtsText(transcript)}
                className="text-xs font-medium text-violet-600 hover:text-violet-700"
              >
                Use Transcription
              </button>
            )}
          </div>

          <textarea
            rows={4}
            value={ttsText}
            onChange={(e) => setTtsText(e.target.value)}
            disabled={isGeneratingTts}
            placeholder="Enter text to convert into natural speech..."
            className="w-full resize-y rounded-xl border border-slate-200 bg-slate-50/50 p-3.5 text-sm text-slate-800 placeholder:text-slate-400 focus:border-violet-400 focus:bg-white focus:outline-none disabled:opacity-60"
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-600">
                Voice
              </label>
              <select
                value={ttsVoice}
                onChange={(e) => setTtsVoice(e.target.value)}
                disabled={isGeneratingTts}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-violet-500 focus:outline-none"
              >
                <option value="alloy">Alloy</option>
                <option value="echo">Echo</option>
                <option value="fable">Fable</option>
                <option value="onyx">Onyx</option>
                <option value="nova">Nova</option>
                <option value="shimmer">Shimmer</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-600">
                Speed ({ttsSpeed.toFixed(1)}x)
              </label>
              <input
                type="range"
                min={0.5}
                max={2.0}
                step={0.1}
                value={ttsSpeed}
                onChange={(e) => setTtsSpeed(Number(e.target.value))}
                disabled={isGeneratingTts}
                className="w-full accent-violet-600"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={handleGenerateTts}
            disabled={isGeneratingTts || !ttsText.trim()}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-5 py-2.5 text-sm font-medium text-white shadow-sm transition-all hover:brightness-110 disabled:opacity-50"
          >
            {isGeneratingTts ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Generating Speech...
              </>
            ) : (
              <>
                <Volume2 className="h-4 w-4" />
                Generate Speech
              </>
            )}
          </button>

          {ttsAudioUrl && (
            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <audio
                ref={ttsAudioRef}
                src={ttsAudioUrl}
                onLoadedMetadata={(e) =>
                  setTtsDuration(e.currentTarget.duration)
                }
                onEnded={() => setIsPlayingTts(false)}
                className="hidden"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleToggleTtsPlay}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-violet-700"
                  >
                    {isPlayingTts ? (
                      <>
                        <Pause className="h-3.5 w-3.5" />
                        Pause
                      </>
                    ) : (
                      <>
                        <Play className="h-3.5 w-3.5" />
                        Play
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={handleStopTts}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                  >
                    <Square className="h-3.5 w-3.5" />
                    Stop
                  </button>
                  {ttsDuration !== null && (
                    <span className="text-xs text-slate-500">
                      {Math.round(ttsDuration)}s
                    </span>
                  )}
                </div>
                <a
                  href={ttsAudioUrl}
                  download={`ai-lab-speech-${ttsVoice}.mp3`}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download
                </a>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Live Transcription Card */}
      <div className="space-y-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900">
            Live Transcription
          </h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              disabled={!displayValue.trim()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-500" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy Text
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleClear}
              disabled={!displayValue.trim() && !error}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50 disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear Text
            </button>
          </div>
        </div>

        <textarea
          rows={6}
          value={displayValue}
          onChange={(e) => {
            setInterimText('');
            setTranscript(e.target.value);
          }}
          placeholder="Your speech transcription will appear here. You can also edit the text directly..."
          className="w-full resize-y rounded-xl border border-slate-200 bg-slate-50/50 p-4 text-sm leading-relaxed text-slate-800 placeholder:text-slate-400 focus:border-violet-400 focus:bg-white focus:outline-none"
        />
      </div>
    </div>
  );
}
