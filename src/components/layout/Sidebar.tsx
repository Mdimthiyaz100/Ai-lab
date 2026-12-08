'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Home,
  MessageSquare,
  Image as ImageIcon,
  ScanSearch,
  Mic,
  Bot,
  BookOpen,
  Sparkles,
  ChevronDown,
  X,
} from 'lucide-react';

const primaryNav = [
  { label: 'Home', href: '/', icon: Home },
  { label: 'Chatbot', href: '/chatbot', icon: MessageSquare },
  { label: 'Image Generator', href: '/image-generator', icon: ImageIcon },
  { label: 'AI Analyzer', href: '/ai-analyzer', icon: ScanSearch },
  { label: 'Voice Assistant', href: '/voice-assistant', icon: Mic },
  { label: 'AI Agent', href: '/ai-agent', icon: Bot },
  { label: 'Knowledge Base', href: '/knowledge-base', icon: BookOpen },
];

interface SidebarProps {
  mobileOpen?: boolean;
  onClose?: () => void;
}

export function Sidebar({ mobileOpen = false, onClose }: SidebarProps) {
  const pathname = usePathname();

  const content = (
    <aside className="flex h-full w-60 shrink-0 flex-col justify-between border-r border-white/70 bg-white/75 px-3.5 py-5 backdrop-blur-xl">
      <div>
        <div className="mb-7 flex items-center justify-between px-2">
          <Link href="/" onClick={onClose} className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 via-violet-600 to-purple-500 text-white shadow-md shadow-indigo-500/25">
              <Sparkles className="h-5 w-5" />
            </div>
            <span className="text-base font-bold tracking-tight text-slate-900">
              AI Lab <span className="text-amber-400">✨</span>
            </span>
          </Link>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close navigation"
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 md:hidden"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        <nav className="space-y-1">
          {primaryNav.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onClose}
                className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-gradient-to-r from-indigo-600 via-violet-600 to-purple-500 text-white shadow-md shadow-indigo-500/25'
                    : 'text-slate-600 hover:bg-violet-50/70 hover:text-slate-900'
                }`}
              >
                <Icon
                  className={`h-4 w-4 ${
                    isActive ? 'text-white' : 'text-slate-500'
                  }`}
                />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>

      <button
        type="button"
        className="flex w-full items-center justify-between rounded-xl border border-slate-200/70 bg-white/80 px-3 py-2.5 text-left shadow-xs transition-colors hover:bg-white"
      >
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-indigo-600 to-violet-600 text-xs font-semibold text-white">
            M
          </div>
          <div>
            <div className="text-xs font-semibold text-slate-900">
              Mohamed Imthiyaz
            </div>
            <div className="text-[11px] text-slate-500">Free Plan</div>
          </div>
        </div>
        <ChevronDown className="h-4 w-4 text-slate-400" />
      </button>
    </aside>
  );

  return (
    <>
      <div className="hidden h-full md:block">{content}</div>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-xs"
            onClick={onClose}
          />
          <div className="relative z-10 h-full">{content}</div>
        </div>
      )}
    </>
  );
}
