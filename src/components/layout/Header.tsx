'use client';

import React from 'react';
import { Search, Bell, Menu } from 'lucide-react';

interface HeaderProps {
  onMenuClick?: () => void;
}

export function Header({ onMenuClick }: HeaderProps) {
  return (
    <header className="flex h-16 shrink-0 items-center justify-between gap-4 border-b border-white/70 bg-white/60 px-4 backdrop-blur-xl md:px-8">
      <div className="flex flex-1 items-center gap-3">
        {onMenuClick && (
          <button
            type="button"
            onClick={onMenuClick}
            aria-label="Open navigation"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 md:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>
        )}

        <div className="flex w-full max-w-md items-center justify-between rounded-xl border border-white/80 bg-white/85 px-3.5 py-2 shadow-xs">
          <div className="flex flex-1 items-center gap-2.5">
            <Search className="h-4 w-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search tools, models, or your practice..."
              className="w-full bg-transparent text-xs text-slate-700 placeholder:text-slate-400 focus:outline-none"
            />
          </div>
          <kbd className="hidden rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-medium text-slate-500 sm:inline-block">
            Ctrl + K
          </kbd>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <button
          type="button"
          aria-label="Notifications"
          className="relative flex h-9 w-9 items-center justify-center rounded-full bg-white/80 text-slate-700 shadow-xs transition-colors hover:bg-white"
        >
          <Bell className="h-4 w-4" />
          <span className="absolute top-2 right-2 h-2 w-2 rounded-full bg-indigo-600 ring-2 ring-white" />
        </button>
        <div
          title="Mohamed Imthiyaz"
          className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-indigo-600 to-violet-600 text-xs font-semibold text-white shadow-xs"
        >
          M
        </div>
      </div>
    </header>
  );
}
