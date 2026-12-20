'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowRight, Calendar, Flag, Target } from 'lucide-react';
import { useCsc } from '@/components/csc-provider';
import { computeDeliverableReadiness, computeObjectiveProgress } from '@/lib/progress';

type TimelineFilter = 'all' | 'objectives' | 'deliverables' | 'events';

interface TimelineRow {
  id: string;
  kind: 'objective' | 'deliverable' | 'event';
  title: string;
  subtitle: string;
  status: string;
  startMs: number;
  endMs: number;
  progress: number;
  href?: string;
  barClass: string;
}

function parseDate(str: string | null | undefined): number | null {
  if (!str) return null;
  const d = new Date(str.includes('T') ? str : `${str}T00:00:00`);
  return Number.isNaN(d.getTime()) ? null : d.getTime();
}

function formatMonth(ms: number): string {
  return new Date(ms).toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
}

function formatShortDate(ms: number): string {
  return new Date(ms).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export default function TimelinePage() {
  const shouldReduceMotion = useReducedMotion();
  const { activeTerm, objectives, deliverables, tasks, events, committees } = useCsc();
  const [filter, setFilter] = useState<TimelineFilter>('all');
  const [nowMs] = useState(() => Date.now());

  const { rows, rangeStart, rangeEnd, months } = useMemo(() => {
    const termObjectives = objectives.filter((o) => o.academic_term_id === activeTerm.id);
    const termEvents = events.filter((e) => e.academic_term_id === activeTerm.id);
    const termObjIds = new Set(termObjectives.map((o) => o.id));
    const termDeliverables = deliverables.filter(
      (d) => termObjIds.has(d.objective_id) && d.status !== 'CANCELLED'
    );

    const parsedTermStart = parseDate(activeTerm.start_date) ?? nowMs - 30 * 86400000;
    const parsedTermEnd = parseDate(activeTerm.end_date) ?? nowMs + 90 * 86400000;

    let minMs = Math.min(parsedTermStart, nowMs);
    let maxMs = Math.max(parsedTermEnd, nowMs + 14 * 86400000);

    const built: TimelineRow[] = [];

    termObjectives.forEach((obj) => {
      const prog = computeObjectiveProgress(obj, deliverables);
      const objDels = termDeliverables.filter((d) => d.objective_id === obj.id);
      const delTaskDates = tasks
        .filter((t) => objDels.some((d) => d.id === t.deliverable_id) && t.due_date)
        .map((t) => parseDate(t.due_date))
        .filter((v): v is number => v !== null);

      const startMs = parsedTermStart;
      const endMs =
        delTaskDates.length > 0 ? Math.max(...delTaskDates) : parsedTermEnd;
      minMs = Math.min(minMs, startMs);
      maxMs = Math.max(maxMs, endMs);

      built.push({
        id: `obj-${obj.id}`,
        kind: 'objective',
        title: obj.title,
        subtitle: `${prog.verifiedDeliverables}/${prog.totalDeliverables} deliverables verified`,
        status: `${prog.completionPercentage}%`,
        startMs,
        endMs: Math.max(endMs, startMs + 7 * 86400000),
        progress: prog.completionPercentage,
        href: '/dashboard',
        barClass: 'bg-[var(--primary)]',
      });
    });

    termDeliverables.forEach((del) => {
      const readiness = computeDeliverableReadiness(del.id, tasks);
      const com = committees.find((c) => c.id === del.committee_id);
      const delTasks = tasks
        .filter((t) => t.deliverable_id === del.id && t.status !== 'CANCELLED' && t.due_date)
        .map((t) => parseDate(t.due_date))
        .filter((v): v is number => v !== null);

      const startMs =
        delTasks.length > 0
          ? Math.min(...delTasks) - 10 * 86400000
          : parsedTermStart + 7 * 86400000;
      const endMs =
        parseDate(del.verified_at) ??
        (delTasks.length > 0 ? Math.max(...delTasks) : parsedTermStart + 45 * 86400000);

      minMs = Math.min(minMs, startMs);
      maxMs = Math.max(maxMs, endMs);

      built.push({
        id: `del-${del.id}`,
        kind: 'deliverable',
        title: del.title,
        subtitle: `${com?.name ?? 'Committee'} - ${readiness.verifiedCount}/${readiness.activeCount} tasks`,
        status: del.status,
        startMs,
        endMs: Math.max(endMs, startMs + 7 * 86400000),
        progress: readiness.readinessPercent,
        href: `/committees/${com?.slug ?? 'media-event'}`,
        barClass:
          del.status === 'VERIFIED'
            ? 'bg-emerald-500'
            : del.status === 'FOR_VERIFICATION'
            ? 'bg-amber-500'
            : 'bg-blue-400',
      });
    });

    termEvents.forEach((ev) => {
      const evMs = parseDate(ev.event_date) ?? nowMs;
      minMs = Math.min(minMs, evMs - 3 * 86400000);
      maxMs = Math.max(maxMs, evMs + 3 * 86400000);

      built.push({
        id: `ev-${ev.id}`,
        kind: 'event',
        title: ev.title,
        subtitle: `${ev.location} - ${formatShortDate(evMs)}`,
        status: ev.status,
        startMs: evMs,
        endMs: evMs + 2 * 86400000,
        progress: ev.status === 'CONCLUDED' ? 100 : ev.status === 'SCHEDULED' ? 60 : 20,
        href: '/events',
        barClass:
          ev.status === 'CONCLUDED'
            ? 'bg-emerald-600'
            : ev.status === 'CANCELLED'
            ? 'bg-slate-400'
            : 'bg-amber-500',
      });
    });

    const span = Math.max(maxMs - minMs, 30 * 86400000);
    const padStart = minMs - span * 0.03;
    const padEnd = maxMs + span * 0.05;

    const monthTicks: { label: string; pct: number }[] = [];
    const cursor = new Date(padStart);
    cursor.setDate(1);
    cursor.setHours(0, 0, 0, 0);
    while (cursor.getTime() <= padEnd) {
      const t = cursor.getTime();
      if (t >= padStart) {
        monthTicks.push({
          label: formatMonth(t),
          pct: ((t - padStart) / (padEnd - padStart)) * 100,
        });
      }
      cursor.setMonth(cursor.getMonth() + 1);
    }

    return {
      rows: built,
      rangeStart: padStart,
      rangeEnd: padEnd,
      months: monthTicks,
    };
  }, [activeTerm, objectives, deliverables, tasks, events, committees, nowMs]);

  const filtered = rows.filter((r) => {
    if (filter === 'all') return true;
    if (filter === 'objectives') return r.kind === 'objective';
    if (filter === 'deliverables') return r.kind === 'deliverable';
    return r.kind === 'event';
  });

  const totalSpan = Math.max(rangeEnd - rangeStart, 1);
  const todayPct = Math.max(0, Math.min(100, ((nowMs - rangeStart) / totalSpan) * 100));

  const kindIcon = (kind: TimelineRow['kind']) => {
    if (kind === 'objective') return <Target className="h-3.5 w-3.5 shrink-0 text-[var(--primary)]" />;
    if (kind === 'deliverable') return <Flag className="h-3.5 w-3.5 shrink-0 text-amber-600" />;
    return <Calendar className="h-3.5 w-3.5 shrink-0 text-emerald-600" />;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--foreground)]">
            Term Timeline
          </h1>
          <p className="mt-0.5 text-sm text-[var(--muted)]">
            Read-only Gantt view for {activeTerm.name} ({activeTerm.start_date} to {activeTerm.end_date})
          </p>
        </div>

        {/* Filter Pill Tabs */}
        <div
          role="group"
          aria-label="Filter timeline items"
          className="inline-flex flex-wrap items-center rounded-full border border-[var(--border-color)] bg-[var(--surface)] p-1"
        >
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'objectives', label: 'Objectives' },
              { id: 'deliverables', label: 'Deliverables' },
              { id: 'events', label: 'Events' },
            ] as const
          ).map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                aria-pressed={active}
                onClick={() => setFilter(tab.id)}
                className={`relative z-10 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? 'text-[var(--accent-foreground)]'
                    : 'text-[var(--muted)] hover:text-[var(--foreground)]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="timeline-filter-pill"
                    transition={
                      shouldReduceMotion
                        ? { duration: 0 }
                        : { type: 'spring', stiffness: 420, damping: 32 }
                    }
                    className="absolute inset-0 -z-10 rounded-full bg-[var(--accent)]"
                  />
                )}
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Gantt Chart Container */}
      <div className="overflow-hidden rounded-2xl border border-[var(--border-color)] bg-[var(--surface)] shadow-xs">
        <div className="overflow-x-auto">
          <div className="min-w-[780px]">
            {/* Month Scale Header */}
            <div className="grid grid-cols-[260px_1fr] border-b border-[var(--border-color)] bg-[var(--surface-muted)]/60">
              <div className="px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">
                Item ({filtered.length})
              </div>
              <div className="relative h-10">
                {months.map((m, idx) => (
                  <div
                    key={`${m.label}-${idx}`}
                    style={{ left: `${m.pct}%` }}
                    className="absolute inset-y-0 flex items-center border-l border-[var(--border-color)] pl-1.5 font-mono text-[10px] font-semibold text-[var(--muted)]"
                  >
                    {m.label}
                  </div>
                ))}
                {/* Today Pill Marker */}
                <div
                  style={{ left: `${todayPct}%` }}
                  className="pointer-events-none absolute top-1 z-20 -translate-x-1/2 rounded-full bg-red-600 px-1.5 py-0.5 font-mono text-[9px] font-bold text-white"
                >
                  TODAY
                </div>
              </div>
            </div>

            {/* Rows */}
            {filtered.length === 0 ? (
              <p className="p-8 text-center text-sm text-[var(--muted)]">
                No items found for this filter in {activeTerm.name}.
              </p>
            ) : (
              <div className="divide-y divide-[var(--border-color)]">
                {filtered.map((row, idx) => {
                  const leftPct = Math.max(0, ((row.startMs - rangeStart) / totalSpan) * 100);
                  const rawWidthPct = ((row.endMs - row.startMs) / totalSpan) * 100;
                  const widthPct = Math.max(2, Math.min(100 - leftPct, rawWidthPct));

                  return (
                    <motion.div
                      key={row.id}
                      initial={shouldReduceMotion ? false : { opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={
                        shouldReduceMotion
                          ? { duration: 0 }
                          : { duration: 0.2, delay: Math.min(idx * 0.025, 0.25) }
                      }
                      className="grid grid-cols-[260px_1fr] items-center hover:bg-[var(--surface-muted)]/40"
                    >
                      <div className="flex min-w-0 items-center justify-between gap-2 px-4 py-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            {kindIcon(row.kind)}
                            <span className="truncate text-xs font-semibold text-[var(--foreground)]">
                              {row.title}
                            </span>
                          </div>
                          <p className="mt-0.5 truncate text-[11px] text-[var(--muted)]">
                            {row.subtitle}
                          </p>
                        </div>
                        {row.href && (
                          <Link
                            href={row.href}
                            aria-label={`Open ${row.title}`}
                            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[var(--muted)] transition-colors hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)]"
                          >
                            <ArrowRight className="h-3.5 w-3.5" />
                          </Link>
                        )}
                      </div>

                      <div className="relative h-12 px-1">
                        {/* Vertical Month Lines */}
                        {months.map((m, mIdx) => (
                          <div
                            key={mIdx}
                            style={{ left: `${m.pct}%` }}
                            className="pointer-events-none absolute inset-y-0 border-l border-[var(--border-color)]/60"
                          />
                        ))}

                        {/* Vertical Today Marker Line */}
                        <div
                          style={{ left: `${todayPct}%` }}
                          className="pointer-events-none absolute inset-y-0 z-10 w-0.5 bg-red-500/80"
                        />

                        {/* Bar */}
                        <motion.div
                          title={`${row.title} (${formatShortDate(row.startMs)} - ${formatShortDate(row.endMs)})`}
                          initial={shouldReduceMotion ? false : { scaleX: 0, opacity: 0.4 }}
                          animate={{ scaleX: 1, opacity: 1 }}
                          transition={
                            shouldReduceMotion
                              ? { duration: 0 }
                              : { duration: 0.45, delay: Math.min(idx * 0.02, 0.2), ease: 'easeOut' }
                          }
                          style={{
                            left: `${leftPct}%`,
                            width: `${widthPct}%`,
                            transformOrigin: 'left center',
                          }}
                          className={`absolute top-1/2 flex h-6 -translate-y-1/2 items-center overflow-hidden rounded-full px-2 text-[10px] font-semibold text-white shadow-xs ${row.barClass}`}
                        >
                          <span className="truncate">{row.status}</span>
                        </motion.div>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--muted)]">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[var(--primary)]" /> Objective
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-blue-400" /> Deliverable (Active)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> Review / Scheduled Event
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Verified / Concluded
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-0.5 bg-red-500" /> Today
        </span>
      </div>
    </div>
  );
}
