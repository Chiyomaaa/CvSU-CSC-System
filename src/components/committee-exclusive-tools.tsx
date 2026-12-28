'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowUpRight, Lock } from 'lucide-react';
import { useCsc } from '@/components/csc-provider';
import {
  canAccessCommitteeTools,
  getCommitteeExclusiveFeatures,
} from '@/lib/committee-features';

export function CommitteeExclusiveTools({
  committeeSlug,
  committeeId,
  committeeName,
}: {
  committeeSlug: string;
  committeeId: string;
  committeeName: string;
}) {
  const { currentProfile, currentAssignment } = useCsc();
  const allowed = canAccessCommitteeTools({
    profile: currentProfile,
    userCommitteeId: currentAssignment?.committee_id,
    targetCommitteeId: committeeId,
  });

  if (!allowed) return null;

  const features = getCommitteeExclusiveFeatures(committeeSlug);
  if (features.length === 0) return null;

  return (
    <section className="space-y-3 rounded-2xl border border-[var(--border-color)] bg-[var(--surface)] p-5 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-[var(--foreground)]">
            {committeeName} Exclusive Tools
          </h2>
          <p className="text-xs text-[var(--muted)]">
            Visible only to {committeeName}, Executive Board, and System Stewards.
          </p>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border-color)] bg-[var(--surface-muted)] px-2.5 py-1 text-[11px] font-semibold text-[var(--muted)]">
          <Lock className="h-3 w-3" aria-hidden="true" />
          Restricted
        </span>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {features.map((feature) => (
          <div
            key={feature.id}
            className="flex flex-col justify-between gap-3 rounded-xl border border-[var(--border-color)] bg-[var(--surface-muted)]/60 p-4"
          >
            <div className="space-y-1">
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-sm font-semibold text-[var(--foreground)]">
                  {feature.title}
                </h3>
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                    feature.status === 'active'
                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                      : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {feature.status}
                </span>
              </div>
              <p className="text-xs text-[var(--muted)]">{feature.description}</p>
            </div>
            {feature.href ? (
              <Link
                href={feature.href}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--primary)] hover:underline"
              >
                Open tool <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            ) : (
              <span className="text-[11px] text-[var(--muted)]">Planned module</span>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
