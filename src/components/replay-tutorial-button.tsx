'use client';

import React from 'react';
import { PlayCircle } from 'lucide-react';
import { useTour } from '@/components/tour-provider';

export function ReplayTutorialButton() {
  const { replayCurrentTour } = useTour();

  return (
    <button
      type="button"
      onClick={() => replayCurrentTour()}
      className="inline-flex items-center gap-2 rounded-full bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-foreground)] transition-opacity hover:opacity-90"
    >
      <PlayCircle className="h-4 w-4" aria-hidden="true" />
      Replay tutorial
    </button>
  );
}
