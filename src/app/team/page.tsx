'use client';

import React, { useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { AlertTriangle, CheckCircle2, Users } from 'lucide-react';
import { useCsc } from '@/components/csc-provider';
import { CountUpNumber, RadialGauge } from '@/components/dashboard-motion';

function localDateStr(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const TARGET_CAPACITY_PER_OFFICER = 5;

export default function TeamWorkloadPage() {
  const shouldReduceMotion = useReducedMotion();
  const { users, tasks, committees, roleAssignments, activeTerm } = useCsc();
  const [committeeFilter, setCommitteeFilter] = useState<string>('all');
  const [todayStr] = useState(() => localDateStr(new Date()));

  const { officerRows, totalOpen, totalOverdue, capacityPct } = useMemo(() => {
    const activeTasks = tasks.filter((t) => t.status !== 'CANCELLED');
    const scopedTasks =
      committeeFilter === 'all'
        ? activeTasks
        : activeTasks.filter((t) => t.committee_id === committeeFilter);

    const rows = users
      .map((u) => {
        const userTasks = scopedTasks.filter((t) => t.assigned_to_user_id === u.id);
        const todo = userTasks.filter((t) => t.status === 'TODO').length;
        const inProgress = userTasks.filter((t) => t.status === 'IN_PROGRESS').length;
        const review = userTasks.filter((t) => t.status === 'FOR_REVIEW').length;
        const verified = userTasks.filter((t) => t.status === 'VERIFIED').length;
        const open = todo + inProgress + review;
        const overdue = userTasks.filter(
          (t) => t.due_date && t.status !== 'VERIFIED' && t.due_date < todayStr
        ).length;
        const utilPct = Math.min(100, Math.round((open / TARGET_CAPACITY_PER_OFFICER) * 100));
        const assignment = roleAssignments.find(
          (a) => a.user_id === u.id && a.academic_term_id === activeTerm.id
        );
        const committee = assignment?.committee_id
          ? committees.find((c) => c.id === assignment.committee_id)
          : undefined;

        return {
          user: u,
          roleTitle: assignment?.position_title ?? 'Officer',
          committeeName: committee?.name ?? 'General',
          committeeId: assignment?.committee_id ?? null,
          todo,
          inProgress,
          review,
          verified,
          open,
          total: userTasks.length,
          overdue,
          utilPct,
        };
      })
      .filter((r) => committeeFilter === 'all' || r.committeeId === committeeFilter || r.total > 0)
      .sort((a, b) => b.open - a.open || b.verified - a.verified);

    const openSum = rows.reduce((sum, r) => sum + r.open, 0);
    const overdueSum = rows.reduce((sum, r) => sum + r.overdue, 0);
    const maxCap = Math.max(rows.length * TARGET_CAPACITY_PER_OFFICER, 1);
    const capPct = Math.min(100, Math.round((openSum / maxCap) * 100));

    return {
      officerRows: rows,
      totalOpen: openSum,
      totalOverdue: overdueSum,
      capacityPct: capPct,
    };
  }, [users, tasks, committees, roleAssignments, activeTerm.id, committeeFilter, todayStr]);

  const fadeUp = (delay = 0) =>
    shouldReduceMotion
      ? {}
      : {
          initial: { opacity: 0, y: 10 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.24, delay, ease: 'easeOut' as const },
        };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[var(--foreground)]">
          Team Workload & Capacity
        </h1>
        <p className="mt-0.5 text-sm text-[var(--muted)]">
          Per-officer task load for {activeTerm.name} (target capacity: {TARGET_CAPACITY_PER_OFFICER} open tasks per officer)
        </p>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <motion.div
          {...fadeUp(0)}
          className="flex items-center justify-between gap-4 rounded-2xl border border-neutral-800 bg-neutral-950 p-5 text-white shadow-sm sm:col-span-2 lg:col-span-1"
        >
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
              Team Capacity
            </p>
            <p className="mt-2 text-3xl font-bold tracking-tight">
              <CountUpNumber value={totalOpen} />
            </p>
            <p className="mt-1 text-xs text-neutral-400">Open assigned tasks</p>
          </div>
          <RadialGauge
            percent={capacityPct}
            indicatorClass={capacityPct >= 85 ? 'stroke-amber-400' : 'stroke-emerald-400'}
          />
        </motion.div>

        <motion.div
          {...fadeUp(0.05)}
          className="flex flex-col justify-between rounded-2xl border border-[var(--border-color)] bg-[var(--surface)] p-5 shadow-xs"
        >
          <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">
            <Users className="h-3.5 w-3.5" /> Officers
          </p>
          <p className="mt-2 text-3xl font-bold tracking-tight text-[var(--foreground)]">
            <CountUpNumber value={officerRows.length} />
          </p>
          <p className="mt-1 text-xs text-[var(--muted)]">In selected view</p>
        </motion.div>

        <motion.div
          {...fadeUp(0.1)}
          className="flex flex-col justify-between rounded-2xl border border-[var(--border-color)] bg-[var(--surface)] p-5 shadow-xs"
        >
          <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">
            <AlertTriangle className="h-3.5 w-3.5 text-red-500" /> Overdue Tasks
          </p>
          <p className="mt-2 text-3xl font-bold tracking-tight text-red-600">
            <CountUpNumber value={totalOverdue} />
          </p>
          <p className="mt-1 text-xs text-[var(--muted)]">Past due date</p>
        </motion.div>

        <motion.div
          {...fadeUp(0.15)}
          className="flex flex-col justify-between rounded-2xl border border-[var(--border-color)] bg-[var(--surface)] p-5 shadow-xs"
        >
          <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> Verified Tasks
          </p>
          <p className="mt-2 text-3xl font-bold tracking-tight text-emerald-600">
            <CountUpNumber value={officerRows.reduce((sum, r) => sum + r.verified, 0)} />
          </p>
          <p className="mt-1 text-xs text-[var(--muted)]">Completed and signed off</p>
        </motion.div>
      </div>

      {/* Committee Filter Pills */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setCommitteeFilter('all')}
          className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
            committeeFilter === 'all'
              ? 'bg-[var(--accent)] text-[var(--accent-foreground)]'
              : 'border border-[var(--border-color)] bg-[var(--surface)] text-[var(--muted)] hover:text-[var(--foreground)]'
          }`}
        >
          All Committees
        </button>
        {committees.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setCommitteeFilter(c.id)}
            className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
              committeeFilter === c.id
                ? 'bg-[var(--accent)] text-[var(--accent-foreground)]'
                : 'border border-[var(--border-color)] bg-[var(--surface)] text-[var(--muted)] hover:text-[var(--foreground)]'
            }`}
          >
            {c.name}
          </button>
        ))}
      </div>

      {/* Officer Workload Bars */}
      <div className="divide-y divide-[var(--border-color)] overflow-hidden rounded-2xl border border-[var(--border-color)] bg-[var(--surface)] shadow-xs">
        {officerRows.length === 0 ? (
          <p className="p-8 text-center text-sm text-[var(--muted)]">
            No officers match this filter.
          </p>
        ) : (
          officerRows.map((row, idx) => {
            const initials = `${row.user.first_name[0] ?? ''}${row.user.last_name[0] ?? ''}`.toUpperCase();
            const badgeLabel =
              row.open >= TARGET_CAPACITY_PER_OFFICER
                ? 'At Capacity'
                : row.open >= 3
                ? 'Balanced'
                : 'Available';
            const badgeClass =
              row.open >= TARGET_CAPACITY_PER_OFFICER
                ? 'bg-red-100 text-red-700'
                : row.open >= 3
                ? 'bg-amber-100 text-amber-800'
                : 'bg-emerald-100 text-emerald-800';

            const denom = Math.max(row.total, TARGET_CAPACITY_PER_OFFICER);
            const todoPct = (row.todo / denom) * 100;
            const ipPct = (row.inProgress / denom) * 100;
            const revPct = (row.review / denom) * 100;
            const verPct = (row.verified / denom) * 100;

            return (
              <motion.div
                key={row.user.id}
                initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={
                  shouldReduceMotion
                    ? { duration: 0 }
                    : { duration: 0.22, delay: Math.min(idx * 0.03, 0.24) }
                }
                className="flex flex-col gap-3 p-4 md:flex-row md:items-center md:justify-between"
              >
                <div className="flex min-w-0 items-center gap-3 md:w-72">
                  <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--surface-muted)] font-mono text-xs font-bold text-[var(--foreground)]">
                    {initials}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[var(--foreground)]">
                      {row.user.first_name} {row.user.last_name}
                    </p>
                    <p className="truncate text-xs text-[var(--muted)]">
                      {row.roleTitle} - {row.committeeName}
                    </p>
                  </div>
                </div>

                {/* Stacked Bar */}
                <div className="flex-1 space-y-1.5">
                  <div className="flex h-3 w-full overflow-hidden rounded-full bg-[var(--surface-muted)]">
                    {todoPct > 0 && (
                      <div style={{ width: `${todoPct}%` }} className="bg-slate-400" title={`Backlog: ${row.todo}`} />
                    )}
                    {ipPct > 0 && (
                      <div style={{ width: `${ipPct}%` }} className="bg-blue-500" title={`In Progress: ${row.inProgress}`} />
                    )}
                    {revPct > 0 && (
                      <div style={{ width: `${revPct}%` }} className="bg-amber-500" title={`Review: ${row.review}`} />
                    )}
                    {verPct > 0 && (
                      <div style={{ width: `${verPct}%` }} className="bg-emerald-500" title={`Verified: ${row.verified}`} />
                    )}
                  </div>
                  <div className="flex flex-wrap gap-3 font-mono text-[10px] text-[var(--muted)]">
                    <span>Backlog {row.todo}</span>
                    <span>Active {row.inProgress}</span>
                    <span>Review {row.review}</span>
                    <span>Done {row.verified}</span>
                    {row.overdue > 0 && (
                      <span className="font-bold text-red-600">{row.overdue} OVERDUE</span>
                    )}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2 md:w-36 md:justify-end">
                  <span className="font-mono text-xs font-bold text-[var(--foreground)]">
                    {row.utilPct}%
                  </span>
                  <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${badgeClass}`}>
                    {badgeLabel}
                  </span>
                </div>
              </motion.div>
            );
          })
        )}
      </div>
    </div>
  );
}
