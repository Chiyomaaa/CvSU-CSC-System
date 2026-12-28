'use client';

import React, { useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { AlertTriangle, CheckCircle2, ChevronDown, ChevronRight, Users } from 'lucide-react';
import { useCsc } from '@/components/csc-provider';
import { CountUpNumber, RadialGauge } from '@/components/dashboard-motion';
import { OfficerIdCard, type OfficerCardAccent } from '@/components/officer-id-card';

const CARD_ACCENTS: OfficerCardAccent[] = ['blue', 'emerald', 'violet', 'amber', 'slate'];

function localDateStr(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const TARGET_CAPACITY_PER_OFFICER = 5;

export default function TeamWorkloadPage() {
  const shouldReduceMotion = useReducedMotion();
  const { users, tasks, committees, roleAssignments, activeTerm } = useCsc();
  const [committeeFilter, setCommitteeFilter] = useState<string>('all');
  const [todayStr] = useState(() => localDateStr(new Date()));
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
      (a, b) => b.overdueCount - a.overdueCount || b.openCount - a.openCount || a.name.localeCompare(b.name)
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
      <div data-tour="team-summary" className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <motion.div
          {...fadeUp(0)}
          className="col-span-2 flex items-center justify-between gap-4 rounded-2xl border border-neutral-800 bg-neutral-950 p-4 text-white shadow-sm sm:p-5 lg:col-span-1"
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
          className="flex flex-col justify-between rounded-2xl border border-[var(--border-color)] bg-[var(--surface)] p-4 shadow-xs sm:p-5"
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
          className="flex flex-col justify-between rounded-2xl border border-[var(--border-color)] bg-[var(--surface)] p-4 shadow-xs sm:p-5"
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
          className="flex flex-col justify-between rounded-2xl border border-[var(--border-color)] bg-[var(--surface)] p-4 shadow-xs sm:p-5"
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
      <div
        data-tour="team-filters"
        className="flex flex-nowrap items-center gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0"
      >
        <button
          type="button"
          onClick={() => setCommitteeFilter('all')}
          className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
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
            className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
              committeeFilter === c.id
                ? 'bg-[var(--accent)] text-[var(--accent-foreground)]'
                : 'border border-[var(--border-color)] bg-[var(--surface)] text-[var(--muted)] hover:text-[var(--foreground)]'
            }`}
          >
            {c.name}
          </button>
        ))}
      </div>

      {/* Committee-Grouped Collapsible Officer Workload */}
      {committeeGroups.length === 0 ? (
        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface)] p-8 text-center text-sm text-[var(--muted)] shadow-xs">
          No officers match this filter.
        </div>
      ) : (
        <div data-tour="team-rows" className="space-y-4">
          {committeeGroups.map((group, groupIdx) => {
            const open = isGroupOpen(group.key, groupIdx, group.openCount, group.overdueCount);
            return (
              <section
                key={group.key}
                className="overflow-hidden rounded-2xl border border-[var(--border-color)] bg-[var(--surface)] shadow-xs"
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
                  className="flex w-full flex-wrap items-center justify-between gap-2 bg-[var(--surface-muted)]/60 px-3 py-3 text-left transition-colors hover:bg-[var(--surface-muted)] sm:gap-3 sm:px-4"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    {open ? (
                      <ChevronDown className="h-4 w-4 shrink-0 text-[var(--muted)]" aria-hidden="true" />
                    ) : (
                      <ChevronRight className="h-4 w-4 shrink-0 text-[var(--muted)]" aria-hidden="true" />
                    )}
                    <span className="truncate text-sm font-semibold text-[var(--foreground)]">
                      {group.name}
                    </span>
                  </div>
                  <div className="flex shrink-0 items-center gap-2 text-xs text-[var(--muted)] sm:gap-3">
                    <span>
                      {group.rows.length} {group.rows.length === 1 ? 'member' : 'members'}
                    </span>
                    <span className="rounded-full bg-[var(--surface)] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[var(--foreground)] border border-[var(--border-color)]">
                      {group.openCount} open
                    </span>
                    {group.overdueCount > 0 && (
                      <span className="rounded-full bg-red-100 px-2.5 py-0.5 font-mono text-[11px] font-bold text-red-700">
                        {group.overdueCount} overdue
                      </span>
                    )}
                  </div>
                </button>

                {open && (
                  <div className="grid grid-cols-1 gap-3 border-t border-[var(--border-color)] p-3 sm:p-4 lg:grid-cols-2">
                    {group.rows.map((row, idx) => {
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
                          initial={shouldReduceMotion ? false : { opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={
                            shouldReduceMotion
                              ? { duration: 0 }
                              : { duration: 0.2, delay: Math.min(idx * 0.02, 0.2) }
                          }
                          className="flex flex-col justify-between gap-3 rounded-xl border border-[var(--border-color)] bg-[var(--surface)] p-4"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2 sm:flex-nowrap sm:gap-3">
                            <div className="flex min-w-0 items-center gap-3">
                              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--surface-muted)] font-mono text-xs font-bold text-[var(--foreground)]">
                                {initials}
                              </span>
                              <div className="min-w-0">
                                <p className="truncate text-sm font-semibold text-[var(--foreground)]">
                                  {row.user.first_name} {row.user.last_name}
                                </p>
                                <p className="truncate text-xs text-[var(--muted)]">
                                  {row.roleTitle}
                                </p>
                              </div>
                            </div>

                            <div className="flex shrink-0 items-center gap-2">
                              <span className="font-mono text-xs font-bold text-[var(--foreground)]">
                                {row.utilPct}%
                              </span>
                              <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${badgeClass}`}>
                                {badgeLabel}
                              </span>
                            </div>
                          </div>

                          {row.total === 0 ? (
                            <p className="text-xs text-[var(--muted)]">No tasks yet</p>
                          ) : (
                            <div className="space-y-1.5">
                              <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-[var(--surface-muted)]">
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

      {/* Beta: Officer ID Cards */}
      {officerRows.length > 0 && (
        <section className="space-y-4 pt-2">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold tracking-tight text-[var(--foreground)]">
                Officer ID Cards
              </h2>
              <p className="text-xs text-[var(--muted)]">
                Beta preview of digital ID cards for the current roster.
              </p>
            </div>
            <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-400">
              Beta
            </span>
          </div>
          <div className="grid grid-cols-1 justify-items-center gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {officerRows.map((row, idx) => (
              <OfficerIdCard
                key={row.user.id}
                name={`${row.user.first_name} ${row.user.last_name}`.trim()}
                position={row.roleTitle}
                studentNumber={row.user.student_number}
                term={activeTerm.name}
                committee={row.committeeName}
                standing={row.overdue > 0 ? 'Attention' : 'Good'}
                statusLabel="Active"
                badges={[
                  `${row.open} open`,
                  ...(row.verified > 0 ? [`${row.verified} done`] : []),
                ]}
                accent={CARD_ACCENTS[idx % CARD_ACCENTS.length]}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
