'use client';

import React from 'react';

interface TechnologyBadgeProps {
  name: string;
}

export function TechnologyBadge({ name }: TechnologyBadgeProps) {
  return (
    <span className="inline-flex items-center rounded-lg border border-purple-200/70 bg-purple-50/70 px-2.5 py-1 text-xs font-medium text-slate-800 transition-colors hover:border-purple-300 hover:bg-purple-100/70">
      {name}
    </span>
  );
}
