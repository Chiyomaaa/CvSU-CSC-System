'use client';

import React from 'react';

function cn(...classes: Array<string | undefined | false | null>) {
  return classes.filter(Boolean).join(' ');
}

export type OfficerCardAccent = 'blue' | 'emerald' | 'violet' | 'amber' | 'slate';

export interface OfficerIdCardProps {
  name: string;
  position: string;
  studentNumber?: string | null;
  term?: string;
  committee?: string | null;
  standing?: string | null;
  bio?: string | null;
  statusLabel?: string;
  badges?: string[];
  avatarUrl?: string | null;
  accent?: OfficerCardAccent;
  onEdit?: () => void;
  onViewProfile?: () => void;
  onCustomize?: () => void;
  className?: string;
}

const ACCENT_STYLES: Record<
  OfficerCardAccent,
  { bar: string; dot: string; avatar: string; badge: string }
> = {
  blue: {
    bar: 'from-blue-600 to-cyan-500',
    dot: 'bg-blue-500',
    avatar: 'bg-blue-600/15 border-blue-500/30 text-blue-600 dark:text-blue-400',
    badge: 'bg-blue-500/15 text-blue-700 dark:text-blue-400',
  },
  emerald: {
    bar: 'from-emerald-600 to-teal-500',
    dot: 'bg-emerald-500',
    avatar: 'bg-emerald-600/15 border-emerald-500/30 text-emerald-700 dark:text-emerald-400',
    badge: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400',
  },
  violet: {
    bar: 'from-violet-600 to-fuchsia-500',
    dot: 'bg-violet-500',
    avatar: 'bg-violet-600/15 border-violet-500/30 text-violet-700 dark:text-violet-400',
    badge: 'bg-violet-500/15 text-violet-700 dark:text-violet-400',
  },
  amber: {
    bar: 'from-amber-500 to-orange-500',
    dot: 'bg-amber-500',
    avatar: 'bg-amber-500/15 border-amber-500/30 text-amber-700 dark:text-amber-400',
    badge: 'bg-amber-500/15 text-amber-700 dark:text-amber-400',
  },
  slate: {
    bar: 'from-slate-500 to-slate-400',
    dot: 'bg-slate-500',
    avatar: 'bg-slate-500/15 border-slate-500/30 text-slate-700 dark:text-slate-300',
    badge: 'bg-slate-500/15 text-slate-700 dark:text-slate-300',
  },
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'CS';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function OfficerIdCard({
  name,
  position,
  studentNumber,
  term = '2025-2026',
  committee,
  standing,
  bio,
  statusLabel = 'Active',
  badges = [],
  avatarUrl,
  accent = 'blue',
  onEdit,
  onViewProfile,
  onCustomize,
  className,
}: OfficerIdCardProps) {
  const styles = ACCENT_STYLES[accent];
  const initials = getInitials(name);

  return (
    <div
      className={cn(
        'w-full max-w-[300px] overflow-hidden rounded-2xl border border-[var(--border-color)] bg-[var(--surface)] text-xs text-[var(--foreground)] shadow-lg',
        className
      )}
    >
      {/* Top accent bar */}
      <div className={cn('h-1.5 w-full bg-gradient-to-r', styles.bar)} />

      {/* Header */}
      <div className="flex items-center justify-between gap-2 px-4 pt-3 pb-2">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">
          <span className={cn('h-2 w-2 rounded-full', styles.dot)} aria-hidden="true" />
          <span>CSC · {term}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="rounded-full border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-300">
            Beta
          </span>
          <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
            {statusLabel}
          </span>
        </div>
      </div>

      {/* Identity */}
      <div className="flex items-center gap-3 px-4 py-2">
        <div
          className={cn(
            'flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border text-lg font-bold',
            styles.avatar
          )}
        >
          {avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={avatarUrl} alt={name} className="h-full w-full object-cover" />
          ) : (
            initials
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-bold leading-snug">{name}</div>
          <div className="truncate text-[var(--muted)]">{position}</div>
          {studentNumber ? (
            <div className="mt-0.5 font-mono text-[11px] text-[var(--muted)]">
              ID {studentNumber}
            </div>
          ) : null}
        </div>
      </div>

      {/* Structured details */}
      {(committee || standing) && (
        <div className="mx-4 my-2 grid grid-cols-2 gap-2 rounded-xl border border-[var(--border-color)] bg-[var(--surface-muted)]/70 p-2.5">
          <div className="min-w-0">
            <div className="text-[11px] text-[var(--muted)]">Committee</div>
            <div className="truncate font-semibold">{committee || 'Unassigned'}</div>
          </div>
          <div className="min-w-0">
            <div className="text-[11px] text-[var(--muted)]">Standing</div>
            <div className="truncate font-semibold">{standing || 'Member'}</div>
          </div>
        </div>
      )}

      {/* Bio */}
      {bio ? (
        <p className="px-4 py-1.5 leading-relaxed text-[var(--muted)]">{bio}</p>
      ) : null}

      {/* Badges + Customize cue */}
      <div className="flex flex-wrap items-center gap-1.5 px-4 pt-1 pb-3">
        {badges.map((badge, index) => (
          <span
            key={badge}
            className={cn(
              'rounded-md px-2 py-0.5 text-[11px] font-medium',
              index === 0
                ? styles.badge
                : 'border border-[var(--border-color)] bg-[var(--surface-muted)] text-[var(--muted)]'
            )}
          >
            {badge}
          </span>
        ))}
        <button
          type="button"
          onClick={onCustomize}
          title="Card customization is coming soon"
          className="rounded-md border border-dashed border-[var(--border-color)] px-2 py-0.5 text-[11px] text-[var(--muted)] transition hover:border-blue-500/60 hover:text-blue-600 dark:hover:text-blue-400"
        >
          + Customize
        </button>
      </div>

      {/* Footer actions */}
      {(onEdit || onViewProfile) && (
        <div className="flex items-center gap-2 border-t border-[var(--border-color)] bg-[var(--surface-muted)]/40 px-4 py-2.5">
          {onEdit && (
            <button
              type="button"
              onClick={onEdit}
              className="flex-1 rounded-lg bg-[var(--primary)] py-1.5 font-medium text-[var(--primary-foreground)] transition hover:opacity-90"
            >
              Edit Officer
            </button>
          )}
          {onViewProfile && (
            <button
              type="button"
              onClick={onViewProfile}
              className="rounded-lg border border-[var(--border-color)] bg-[var(--surface)] px-3 py-1.5 font-medium transition hover:bg-[var(--surface-muted)]"
            >
              Profile
            </button>
          )}
        </div>
      )}
    </div>
  );
}
