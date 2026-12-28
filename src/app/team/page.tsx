'use client';

import React, { useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { AlertTriangle, CheckCircle2, ChevronDown, ChevronRight, Users } from 'lucide-react';
import { useCsc } from '@/components/csc-provider';
import { CountUpNumber, RadialGauge } from '@/components/dashboard-motion';

function localDateStr(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function formatEyebrowDate(d: Date): string {
  const weekday = d.toLocaleDateString('en-US', { weekday: 'long' }).toUpperCase();
  const rest = d
    .toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
    .toUpperCase();
  return `${weekday} • ${rest}`;
}

const TARGET_CAPACITY_PER_OFFICER = 5;

export default function TeamWorkloadPage() {
  const shouldReduceMotion = useReducedMotion();
  const { users, tasks, committees, roleAssignments, activeTerm } = useCsc();
  const [committeeFilter, setCommitteeFilter] = useState<string>('all');
  const [todayStr] = useState(() => localDateStr(new Date()));
  const [eyebrowDate] = useState(() => formatEyebrowDate(new Date()));
  const [toggledGroups, setToggledGroups] = useState<Record<string, boolean>>({});

  const { officerRows, committeeGroups, totalOpen, totalOverdue, capacityPct } = useMemo(() => {
    const activeTasks = tasks.filter((t) => t.status !== 'CANCELLED');
    const scopedTasks =
      committeeFilter === 'all'
        ? activeTasks
        : activeTasks.filter((t) => t.committee_id === committeeFilter);

    const rows = users
      .filter((u) => !u.is_steward && !(u.student_number ?? '').startsWith('TEST-'))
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
          committeeId: assignment?.committee_id ?? 'general',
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
      .sort((a, b) => b.overdue - a.overdue || b.open - a.open || b.verified - a.verified);

    const groupMap = new Map<
      string,
      {
        key: string;
        name: string;
        rows: typeof rows;
        openCount: number;
        overdueCount: number;
      }
    >();

    for (const r of rows) {
      const existing = groupMap.get(r.committeeId);
      if (existing) {
        existing.rows.push(r);
        existing.openCount += r.open;
        existing.overdueCount += r.overdue;
      } else {
        groupMap.set(r.committeeId, {
          key: r.committeeId,
          name: r.committeeName,
          rows: [r],
          openCount: r.open,
          overdueCount: r.overdue,
        });
      }
    }

    const groups = Array.from(groupMap.values()).sort(
      (a, b) =>
        b.overdueCount - a.overdueCount || b.openCount - a.openCount || a.name.localeCompare(b.name)
    );

    const openSum = rows.reduce((sum, r) => sum + r.open, 0);
    const overdueSum = rows.reduce((sum, r) => sum + r.overdue, 0);
    const maxCap = Math.max(rows.length * TARGET_CAPACITY_PER_OFFICER, 1);
    const capPct = Math.min(100, Math.round((openSum / maxCap) * 100));

    return {
      officerRows: rows,
      committeeGroups: groups,
      totalOpen: openSum,
      totalOverdue: overdueSum,
      capacityPct: capPct,
    };
  }, [users, tasks, committees, roleAssignments, activeTerm.id, committeeFilter, todayStr]);

  const anyGroupHasWork = committeeGroups.some((g) => g.openCount > 0 || g.overdueCount > 0);
  const isGroupOpen = (groupKey: string, idx: number, openCount: number, overdueCount: number) => {
    if (groupKey in toggledGroups) return toggledGroups[groupKey];
    if (anyGroupHasWork) return openCount > 0 || overdueCount > 0;
    return idx === 0;
  };

  const fadeUp = (delay = 0) =>
    shouldReduceMotion
      ? {}
      : {
          initial: { opacity: 0, y: 8 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.2, delay, ease: 'easeOut' as const },
        };

  return (
    <div className="space-y-8">
      {/* Page Header — matches Dashboard */}
      <motion.div
        {...fadeUp(0)}
        className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border-color)] pb-5"
      >
        <div className="space-y-1.5">
          <p className="font-mono text-[11px] font-medium uppercase tracking-widest text-[var(--muted)]">
            {eyebrowDate}
          </p>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-dot font-bold tracking-tight text-[var(--foreground)] sm:text-3xl">
              Team Workload
            </h1>
            <span className="rounded-[2px] border border-[var(--border-color)] bg-[var(--surface-muted)]/70 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]">
              CAPACITY
            </span>
          </div>
          <p className="font-mono text-xs text-[var(--muted)]">
            Per-officer task load for {activeTerm.name} (target: {TARGET_CAPACITY_PER_OFFICER}{' '}
            open tasks per officer).
          </p>
        </div>
      </motion.div>

      {/* KPI Summary Strip: seamless hairline grid */}
      <div
        data-tour="team-summary"
        className="grid grid-cols-1 gap-px overflow-hidden rounded-[2px] border border-[var(--border-color)] bg-[var(--border-color)] sm:grid-cols-2 lg:grid-cols-4"
      >
        <motion.div
          {...fadeUp(0.04)}
          className="glass-panel flex items-center justify-between gap-4 p-5 sm:col-span-2 lg:col-span-1"
        >
          <div className="min-w-0">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]">
              Team Capacity
            </p>
            <p className="mt-2 font-mono text-3xl font-bold tracking-tight tabular-nums text-[var(--foreground)]">
              <CountUpNumber value={totalOpen} />
            </p>
            <p className="mt-1 font-mono text-[11px] text-[var(--muted)]">Open assigned tasks</p>
          </div>
          <RadialGauge
            percent={capacityPct}
            indicatorClass={capacityPct >= 85 ? 'stroke-amber-400' : 'stroke-emerald-400'}
          />
        </motion.div>

        <motion.div {...fadeUp(0.08)} className="glass-panel flex flex-col justify-between p-5">
          <p className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]">
            <Users className="h-3.5 w-3.5" /> Officers
          </p>
          <p className="mt-2 font-mono text-3xl font-bold tracking-tight tabular-nums text-[var(--foreground)]">
            <CountUpNumber value={officerRows.length} />
          </p>
          <p className="mt-1 font-mono text-[11px] text-[var(--muted)]">In selected view</p>
        </motion.div>

        <motion.div {...fadeUp(0.12)} className="glass-panel flex flex-col justify-between p-5">
          <p className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]">
            <AlertTriangle className="h-3.5 w-3.5 text-red-500" /> Overdue Tasks
          </p>
          <p className="mt-2 font-mono text-3xl font-bold tracking-tight tabular-nums text-red-600">
            <CountUpNumber value={totalOverdue} />
          </p>
          <p className="mt-1 font-mono text-[11px] text-[var(--muted)]">Past due date</p>
        </motion.div>

        <motion.div {...fadeUp(0.16)} className="glass-panel flex flex-col justify-between p-5">
          <p className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> Verified Tasks
          </p>
          <p className="mt-2 font-mono text-3xl font-bold tracking-tight tabular-nums text-emerald-600">
            <CountUpNumber value={officerRows.reduce((sum, r) => sum + r.verified, 0)} />
          </p>
          <p className="mt-1 font-mono text-[11px] text-[var(--muted)]">Completed and signed off</p>
        </motion.div>
      </div>

      {/* Committee Filter Bar */}
      <motion.section {...fadeUp(0.2)} className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">
            Committee Filter
          </h2>
          <span className="font-mono text-[11px] text-[var(--muted)]">
            {committeeGroups.length} {committeeGroups.length === 1 ? 'group' : 'groups'}
          </span>
        </div>
        <div
          data-tour="team-filters"
          className="glass-panel flex flex-wrap items-center gap-1 rounded-[2px] border border-[var(--border-color)] p-1.5"
        >
          <button
            type="button"
            onClick={() => setCommitteeFilter('all')}
            className={`rounded-[2px] border px-2.5 py-1 font-mono text-[11px] font-medium transition-colors ${
              committeeFilter === 'all'
                ? 'border-[var(--border-strong)] bg-[var(--surface-muted)] text-[var(--foreground)]'
                : 'border-transparent text-[var(--muted)] hover:border-[var(--border-color)] hover:bg-[var(--surface-muted)]/40 hover:text-[var(--foreground)]'
            }`}
          >
            All Committees
          </button>
          {committees.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCommitteeFilter(c.id)}
              className={`rounded-[2px] border px-2.5 py-1 font-mono text-[11px] font-medium transition-colors ${
                committeeFilter === c.id
                  ? 'border-[var(--border-strong)] bg-[var(--surface-muted)] text-[var(--foreground)]'
                  : 'border-transparent text-[var(--muted)] hover:border-[var(--border-color)] hover:bg-[var(--surface-muted)]/40 hover:text-[var(--foreground)]'
              }`}
            >
              {c.name}
            </button>
          ))}
        </div>
      </motion.section>

      {/* Committee-Grouped Collapsible Officer Workload */}
      {committeeGroups.length === 0 ? (
        <div className="glass-panel rounded-[2px] border border-dashed border-[var(--border-color)] p-8 text-center font-mono text-xs text-[var(--muted)]">
          No officers match this filter.
        </div>
      ) : (
        <div data-tour="team-rows" className="space-y-4">
          {committeeGroups.map((group, groupIdx) => {
            const open = isGroupOpen(group.key, groupIdx, group.openCount, group.overdueCount);
            return (
              <section
                key={group.key}
                className="glass-panel overflow-hidden rounded-[2px] border border-[var(--border-color)]"
              >
                <button
                  type="button"
                  aria-expanded={open}
                  onClick={() =>
                    setToggledGroups((prev) => ({
                      ...prev,
                      [group.key]: !open,
                    }))
                  }
                  className="flex w-full items-center justify-between gap-3 bg-[var(--surface-muted)]/50 px-4 py-3 text-left transition-colors hover:bg-[var(--surface-muted)]/80"
                >
                  <div className="flex items-center gap-2.5">
                    {open ? (
                      <ChevronDown className="h-4 w-4 text-[var(--muted)]" aria-hidden="true" />
                    ) : (
                      <ChevronRight className="h-4 w-4 text-[var(--muted)]" aria-hidden="true" />
                    )}
                    <span className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--foreground)]">
                      {group.name}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-[var(--muted)]">
                    <span>
                      {group.rows.length} {group.rows.length === 1 ? 'member' : 'members'}
                    </span>
                    <span className="rounded-[2px] border border-[var(--border-color)] bg-[var(--surface)] px-2 py-0.5 text-[10px] font-semibold uppercase text-[var(--foreground)]">
                      {group.openCount} open
                    </span>
                    {group.overdueCount > 0 && (
                      <span className="rounded-[2px] border border-red-200 bg-red-50 px-2 py-0.5 text-[10px] font-bold uppercase text-red-700">
                        {group.overdueCount} overdue
                      </span>
                    )}
                  </div>
                </button>

                {open && (
                  <div className="grid grid-cols-1 gap-3 border-t border-[var(--border-color)] p-4 lg:grid-cols-2">
                    {group.rows.map((row, idx) => {
                      const initials =
                        `${row.user.first_name[0] ?? ''}${row.user.last_name[0] ?? ''}`.toUpperCase();
                      const badgeLabel =
                        row.open >= TARGET_CAPACITY_PER_OFFICER
                          ? 'At Capacity'
                          : row.open >= 3
                          ? 'Balanced'
                          : 'Available';
                      const badgeClass =
                        row.open >= TARGET_CAPACITY_PER_OFFICER
                          ? 'border-red-200 bg-red-50 text-red-700'
                          : row.open >= 3
                          ? 'border-amber-200 bg-amber-50 text-amber-800'
                          : 'border-emerald-200 bg-emerald-50 text-emerald-800';

                      const denom = Math.max(row.total, TARGET_CAPACITY_PER_OFFICER);
                      const todoPct = (row.todo / denom) * 100;
                      const ipPct = (row.inProgress / denom) * 100;
                      const revPct = (row.review / denom) * 100;
                      const verPct = (row.verified / denom) * 100;

                      return (
                        <motion.div
                          key={row.user.id}
                          initial={shouldReduceMotion ? false : { opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={
                            shouldReduceMotion
                              ? { duration: 0 }
                              : { duration: 0.18, delay: Math.min(idx * 0.02, 0.2) }
                          }
                          className="glass-panel-muted flex flex-col justify-between gap-3 rounded-[2px] border border-[var(--border-color)] p-4"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex min-w-0 items-center gap-3">
                              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[2px] border border-[var(--border-strong)] bg-[var(--surface)] font-mono text-xs font-bold text-[var(--foreground)]">
                                {initials}
                              </span>
                              <div className="min-w-0">
                                <p className="truncate text-sm font-semibold text-[var(--foreground)]">
                                  {row.user.first_name} {row.user.last_name}
                                </p>
                                <p className="truncate font-mono text-[11px] text-[var(--muted)]">
                                  {row.roleTitle}
                                </p>
                              </div>
                            </div>

                            <div className="flex shrink-0 items-center gap-2">
                              <span className="font-mono text-xs font-bold tabular-nums text-[var(--foreground)]">
                                {row.utilPct}%
                              </span>
                              <span
                                className={`rounded-[2px] border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wide ${badgeClass}`}
                              >
                                {badgeLabel}
                              </span>
                            </div>
                          </div>

                          {row.total === 0 ? (
                            <p className="font-mono text-[11px] text-[var(--muted)]">
                              No tasks yet
                            </p>
                          ) : (
                            <div className="space-y-1.5">
                              <div className="flex h-2 w-full overflow-hidden rounded-[1px] bg-[var(--surface-muted)]">
                                {todoPct > 0 && (
                                  <div
                                    style={{ width: `${todoPct}%` }}
                                    className="bg-slate-400"
                                    title={`Backlog: ${row.todo}`}
                                  />
                                )}
                                {ipPct > 0 && (
                                  <div
                                    style={{ width: `${ipPct}%` }}
                                    className="bg-blue-500"
                                    title={`In Progress: ${row.inProgress}`}
                                  />
                                )}
                                {revPct > 0 && (
                                  <div
                                    style={{ width: `${revPct}%` }}
                                    className="bg-amber-500"
                                    title={`Review: ${row.review}`}
                                  />
                                )}
                                {verPct > 0 && (
                                  <div
                                    style={{ width: `${verPct}%` }}
                                    className="bg-emerald-500"
                                    title={`Verified: ${row.verified}`}
                                  />
                                )}
                              </div>
                              <div className="flex flex-wrap gap-3 font-mono text-[10px] text-[var(--muted)]">
                                <span>Backlog {row.todo}</span>
                                <span>Active {row.inProgress}</span>
                                <span>Review {row.review}</span>
                                <span>Done {row.verified}</span>
                                {row.overdue > 0 && (
                                  <span className="font-bold text-red-600">
                                    {row.overdue} OVERDUE
                                  </span>
                                )}
                              </div>
                            </div>
                          )}
                        </motion.div>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}