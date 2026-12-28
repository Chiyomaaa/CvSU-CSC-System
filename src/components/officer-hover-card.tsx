'use client';

import React, { useRef, useState } from 'react';
import { OfficerIdCard, type OfficerCardAccent } from '@/components/officer-id-card';

export interface OfficerCustomization {
  accent: OfficerCardAccent;
  badge?: string;
  bio?: string;
}

const ACCENTS: OfficerCardAccent[] = ['blue', 'emerald', 'violet', 'amber', 'slate'];

function storageKey(officerId: string) {
  return `csc-officer-card-custom:${officerId}`;
}

function loadCustom(officerId: string): OfficerCustomization | null {
  try {
    const raw = window.localStorage.getItem(storageKey(officerId));
    if (!raw) return null;
    return JSON.parse(raw) as OfficerCustomization;
  } catch {
    return null;
  }
}

function saveCustom(officerId: string, value: OfficerCustomization) {
  try {
    window.localStorage.setItem(storageKey(officerId), JSON.stringify(value));
  } catch {
    // ignore storage errors
  }
}

interface OfficerHoverCardProps {
  officerId: string;
  name: string;
  position: string;
  studentNumber?: string | null;
  term?: string;
  committee?: string | null;
  standing?: string | null;
  defaultBadges?: string[];
  onEdit?: () => void;
  children: React.ReactNode;
}

export function OfficerHoverCard({
  officerId,
  name,
  position,
  studentNumber,
  term,
  committee,
  standing,
  defaultBadges = [],
  onEdit,
  children,
}: OfficerHoverCardProps) {
  const [open, setOpen] = useState(false);
  const [customizing, setCustomizing] = useState(false);
  const [custom, setCustom] = useState<OfficerCustomization>({ accent: 'blue' });
  const loadedOfficerId = useRef<string | null>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const show = () => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    if (loadedOfficerId.current !== officerId) {
      loadedOfficerId.current = officerId;
      setCustom(loadCustom(officerId) ?? { accent: 'blue' });
    }
    setOpen(true);
  };

  const scheduleHide = () => {
    if (customizing) return;
    closeTimer.current = setTimeout(() => setOpen(false), 160);
  };

  const updateCustom = (next: Partial<OfficerCustomization>) => {
    const merged = { ...custom, ...next };
    setCustom(merged);
    saveCustom(officerId, merged);
  };

  const badges = custom.badge ? [custom.badge, ...defaultBadges] : defaultBadges;

  return (
    <span
      className="relative inline-flex items-center"
      onMouseEnter={show}
      onMouseLeave={scheduleHide}
      onFocus={show}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) {
          setCustomizing(false);
          setOpen(false);
        }
      }}
    >
      <span className="cursor-pointer underline-offset-4 hover:underline">{children}</span>

      {open && (
        <div
          className="absolute left-0 top-full z-50 mt-2 flex flex-col gap-2"
          onMouseEnter={show}
          onMouseLeave={scheduleHide}
        >
          <OfficerIdCard
            name={name}
            position={position}
            studentNumber={studentNumber}
            term={term}
            committee={committee}
            standing={standing}
            bio={custom.bio}
            badges={badges}
            accent={custom.accent}
            onEdit={onEdit}
            onCustomize={() => setCustomizing((v) => !v)}
          />

          {customizing && (
            <div className="w-[300px] space-y-2.5 rounded-xl border border-[var(--border-color)] bg-[var(--surface)] p-3 text-xs shadow-xl">
              <div className="flex items-center justify-between">
                <span className="font-semibold">Customize Card (Beta)</span>
                <button
                  type="button"
                  onClick={() => setCustomizing(false)}
                  className="text-[var(--muted)] hover:text-[var(--foreground)]"
                >
                  Done
                </button>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--muted)]">Accent</span>
                <div className="flex items-center gap-1.5">
                  {ACCENTS.map((a) => (
                    <button
                      key={a}
                      type="button"
                      aria-label={`Set accent ${a}`}
                      onClick={() => updateCustom({ accent: a })}
                      className={`h-5 w-5 rounded-full border ${
                        a === 'blue'
                          ? 'bg-blue-500'
                          : a === 'emerald'
                          ? 'bg-emerald-500'
                          : a === 'violet'
                          ? 'bg-violet-500'
                          : a === 'amber'
                          ? 'bg-amber-500'
                          : 'bg-slate-500'
                      } ${custom.accent === a ? 'ring-2 ring-[var(--foreground)] ring-offset-2 ring-offset-[var(--surface)]' : ''}`}
                    />
                  ))}
                </div>
              </div>
              <div>
                <label className="mb-1 block text-[var(--muted)]">Custom Badge</label>
                <input
                  value={custom.badge ?? ''}
                  onChange={(e) => updateCustom({ badge: e.target.value })}
                  placeholder="e.g. Finance Chair"
                  maxLength={24}
                  className="w-full rounded-md border border-[var(--border-color)] bg-[var(--surface-muted)] px-2 py-1 text-xs outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="mb-1 block text-[var(--muted)]">Short Bio</label>
                <input
                  value={custom.bio ?? ''}
                  onChange={(e) => updateCustom({ bio: e.target.value })}
                  placeholder="One-line tagline..."
                  maxLength={80}
                  className="w-full rounded-md border border-[var(--border-color)] bg-[var(--surface-muted)] px-2 py-1 text-xs outline-none focus:border-blue-500"
                />
              </div>
            </div>
          )}
        </div>
      )}
    </span>
  );
}
