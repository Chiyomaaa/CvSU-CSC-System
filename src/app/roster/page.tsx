'use client';

import React, { useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { useCsc } from '@/components/csc-provider';
import { DataTable, type Column } from '@/components/data-table';
import { EmptyState } from '@/components/ui/empty-state';
import { TerminalSearch } from '@/components/terminal-search';

interface RosterRow {
  id: string;
  studentNumber: string;
  name: string;
  position: string;
  committeeId: string;
  committee: string;
  verified: number;
  attended: number;
  compliance: number;
}

const UPPERCASE_WORDS = new Set(['VP', 'SCA', 'CSC']);

function formatPositionLabel(raw: string): string {
  if (!raw) return 'Member';
  return raw
    .split('_')
    .map((word) => {
      const upper = word.toUpperCase();
      if (UPPERCASE_WORDS.has(upper)) return upper;
      return upper.charAt(0) + upper.slice(1).toLowerCase();
    })
    .join(' ');
}

function formatEyebrowDate(d: Date): string {
  const weekday = d.toLocaleDateString('en-US', { weekday: 'long' }).toUpperCase();
  const rest = d
    .toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
    .toUpperCase();
  return `${weekday} • ${rest}`;
}

export default function RosterPage() {
  const shouldReduceMotion = useReducedMotion();
  const { activeTerm, users, roleAssignments, committees, tasks, events, attendance } = useCsc();
  const [committeeFilter, setCommitteeFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [eyebrowDate] = useState(() => formatEyebrowDate(new Date()));

  const termEvents = useMemo(
    () => events.filter((e) => e.academic_term_id === activeTerm.id && e.status !== 'CANCELLED'),
    [events, activeTerm.id]
  );

  const rows: RosterRow[] = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return users
      .filter((u) => !u.is_steward && !(u.student_number ?? '').startsWith('TEST-'))
      .map((u) => {
        const assignment = roleAssignments.find(
          (ra) => ra.academic_term_id === activeTerm.id && ra.user_id === u.id
        );
        const committee = committees.find((c) => c.id === assignment?.committee_id);
        const verified = tasks.filter(
          (t) => t.assigned_to_user_id === u.id && t.status === 'VERIFIED'
        ).length;
        const attended = attendance.filter(
          (a) =>
            a.user_id === u.id &&
            (a.status === 'PRESENT' || a.status === 'LATE' || a.status === 'EXCUSED')
        ).length;
        const denominator = termEvents.length || 1;
        const rawPosition = (assignment as { position?: string } | undefined)?.position ?? 'Member';
        return {
          id: u.id,
          studentNumber: u.student_number ?? 'Unconfirmed',
          name: `${u.first_name} ${u.last_name}`,
          position: formatPositionLabel(rawPosition),
          committeeId: committee?.id ?? 'governance',
          committee: committee?.name ?? 'Governance / All',
          verified,
          attended,
          compliance: termEvents.length === 0 ? 0 : Math.round((attended / denominator) * 100),
        };
      })
      .filter((r) => {
        const matchesCommittee = committeeFilter === 'all' || r.committeeId === committeeFilter;
        if (!matchesCommittee) return false;
        if (!q) return true;
        return (
          r.name.toLowerCase().includes(q) ||
          r.studentNumber.toLowerCase().includes(q) ||
          r.committee.toLowerCase().includes(q) ||
          r.position.toLowerCase().includes(q)
        );
      });
  }, [
    users,
    roleAssignments,
    activeTerm.id,
    committees,
    tasks,
    attendance,
    termEvents.length,
    committeeFilter,
    searchQuery,
  ]);

  const columns: Column<RosterRow>[] = [
    {
      key: 'student',
      label: 'Student No.',
      sortValue: (r) => r.studentNumber,
      render: (r) => (
        <span className="font-mono text-xs text-[var(--muted)]">{r.studentNumber}</span>
      ),
    },
    {
      key: 'name',
      label: 'Name',
      sortValue: (r) => r.name,
      render: (r) => <span className="font-semibold text-[var(--foreground)]">{r.name}</span>,
    },
    {
      key: 'position',
      label: 'Position',
      sortValue: (r) => r.position,
      render: (r) => <span className="font-mono text-xs text-[var(--foreground)]">{r.position}</span>,
    },
    {
      key: 'committee',
      label: 'Committee',
      sortValue: (r) => r.committee,
      render: (r) => (
        <span className="rounded-[2px] border border-[var(--border-color)] bg-[var(--surface-muted)]/60 px-2 py-0.5 font-mono text-[10px] font-medium text-[var(--foreground)]">
          {r.committee}
        </span>
      ),
    },
    {
      key: 'verified',
      label: 'Verified Tasks',
      sortValue: (r) => r.verified,
      render: (r) =>
        r.verified === 0 ? (
          <span className="font-mono text-xs text-[var(--muted)]">—</span>
        ) : (
          <span className="rounded-[2px] border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-emerald-700">
            {r.verified}
          </span>
        ),
    },
    {
      key: 'standing',
      label: 'Event Standing',
      sortValue: (r) => r.compliance,
      render: (r) =>
        termEvents.length === 0 ? (
          <span className="font-mono text-xs text-[var(--muted)]">—</span>
        ) : (
          <span className="font-mono text-xs tabular-nums">
            <span className="font-semibold text-[var(--foreground)]">{r.compliance}%</span>{' '}
            <span className="text-[var(--muted)]">
              ({r.attended}/{termEvents.length} events)
            </span>
          </span>
        ),
    },
  ];

  const fadeUp = (delay = 0) =>
    shouldReduceMotion
      ? {}
      : {
          initial: { opacity: 0, y: 8 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.2, delay, ease: 'easeOut' as const },
        };

  return (
    <div className="w-full space-y-8">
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
              Member Roster &amp; Standing
            </h1>
            <span className="rounded-[2px] border border-[var(--border-color)] bg-[var(--surface-muted)]/70 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]">
              DIRECTORY
            </span>
          </div>
          <p className="font-mono text-xs text-[var(--muted)]">
            Active-term standing, verified output counts, and event participation for{' '}
            {activeTerm.name}.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label
            htmlFor="roster-committee-filter"
            className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]"
          >
            Committee
          </label>
          <select
            id="roster-committee-filter"
            value={committeeFilter}
            onChange={(e) => setCommitteeFilter(e.target.value)}
            className="rounded-[2px] border border-[var(--border-color)] bg-[var(--surface-muted)] px-2.5 py-1.5 font-mono text-xs font-medium text-[var(--foreground)]"
          >
            <option value="all">All Committees</option>
            {committees.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
            <option value="governance">Governance / All</option>
          </select>
        </div>
      </motion.div>

      {/* Roster Table Section */}
      <motion.section {...fadeUp(0.06)} className="space-y-3">
        <div className="flex items-center justify-between border-b border-[var(--border-color)] pb-2">
          <h2 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--foreground)]">
            Active Members
          </h2>
          <span className="font-mono text-[11px] text-[var(--muted)]">
            {rows.length} {rows.length === 1 ? 'member' : 'members'}
          </span>
        </div>

        <div className="glass-panel space-y-3 overflow-hidden rounded-[2px] border border-[var(--border-color)] p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <TerminalSearch
              value={searchQuery}
              onChange={setSearchQuery}
              prefix="~$"
              placeholder="filter --name --id --committee"
              className="w-full max-w-xl"
            />
            {searchQuery && (
              <span className="font-mono text-[11px] text-[var(--muted)]">
                matches: {rows.length}
              </span>
            )}
          </div>

          {rows.length === 0 ? (
            <div className="rounded-[2px] border border-dashed border-[var(--border-color)] p-6">
              <EmptyState
                title="No members match this filter"
                description="Try clearing the terminal filter, selecting another committee, or adding officers to this term."
              />
            </div>
          ) : (
            <DataTable rows={rows} columns={columns} pageSize={25} />
          )}
        </div>
      </motion.section>
    </div>
  );
}