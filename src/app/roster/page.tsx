'use client';

import React, { useMemo, useState } from 'react';
import { useCsc } from '@/components/csc-provider';
import { DataTable, type Column } from '@/components/data-table';
import { EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import { OfficerHoverCard } from '@/components/officer-hover-card';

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

export default function RosterPage() {
  const { activeTerm, users, roleAssignments, committees, tasks, events, attendance } = useCsc();
  const [committeeFilter, setCommitteeFilter] = useState<string>('all');

  const termEvents = useMemo(
    () => events.filter((e) => e.academic_term_id === activeTerm.id && e.status !== 'CANCELLED'),
    [events, activeTerm.id]
  );

  const rows: RosterRow[] = useMemo(() => {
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
      .filter((r) => committeeFilter === 'all' || r.committeeId === committeeFilter);
  }, [users, roleAssignments, activeTerm.id, committees, tasks, attendance, termEvents.length, committeeFilter]);

  const columns: Column<RosterRow>[] = [
    {
      key: 'student',
      label: 'Student No.',
      sortValue: (r) => r.studentNumber,
      render: (r) => <span className="font-mono text-xs">{r.studentNumber}</span>,
    },
    {
      key: 'name',
      label: 'Name',
      sortValue: (r) => r.name,
      render: (r) => (
        <OfficerHoverCard
          officerId={r.id}
          name={r.name}
          position={r.position}
          studentNumber={r.studentNumber}
          term={activeTerm.name}
          committee={r.committee}
          standing={`${r.compliance}% attendance`}
          defaultBadges={[`${r.verified} verified`]}
        >
          <span className="font-medium">{r.name}</span>
        </OfficerHoverCard>
      ),
    },
    {
      key: 'position',
      label: 'Position',
      sortValue: (r) => r.position,
      render: (r) => <span>{r.position}</span>,
    },
    {
      key: 'committee',
      label: 'Committee',
      sortValue: (r) => r.committee,
      render: (r) => r.committee,
    },
    {
      key: 'verified',
      label: 'Verified Tasks',
      sortValue: (r) => r.verified,
      render: (r) =>
        r.verified === 0 ? (
          <span className="text-slate-400">—</span>
        ) : (
          <span className="font-mono text-xs font-semibold text-emerald-800">{r.verified}</span>
        ),
    },
    {
      key: 'standing',
      label: 'Event Standing',
      sortValue: (r) => r.compliance,
      render: (r) =>
        termEvents.length === 0 ? (
          <span className="text-slate-400">—</span>
        ) : (
          <span className="text-xs">
            <span className="font-semibold">{r.compliance}%</span>{' '}
            <span className="text-slate-600">
              ({r.attended}/{termEvents.length} events)
            </span>
          </span>
        ),
    },
  ];

  return (
    <div className="w-full space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <PageHeader
          title="Member Roster & Standing"
          description={`Active-term standing, verified output counts, and event participation for ${activeTerm.name}.`}
        />

        <div className="flex items-center gap-2">
          <label
            htmlFor="roster-committee-filter"
            className="text-xs font-semibold text-[var(--muted)]"
          >
            Committee:
          </label>
          <select
            id="roster-committee-filter"
            value={committeeFilter}
            onChange={(e) => setCommitteeFilter(e.target.value)}
            className="rounded-lg border border-[var(--border-color)] bg-[var(--surface)] px-3 py-1.5 text-xs font-medium text-[var(--foreground)]"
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
      </div>

      {rows.length === 0 ? (
        <EmptyState
          title="No members match this filter"
          description="Try selecting another committee or add officers to this term."
        />
      ) : (
        <DataTable
          rows={rows}
          columns={columns}
          pageSize={25}
          searchPlaceholder="Search name, student no. or committee…"
          searchFilter={(r, q) =>
            r.name.toLowerCase().includes(q) ||
            r.studentNumber.toLowerCase().includes(q) ||
            r.committee.toLowerCase().includes(q) ||
            r.position.toLowerCase().includes(q)
          }
        />
      )}
    </div>
  );
}
