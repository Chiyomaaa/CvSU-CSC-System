'use client';

import React from 'react';
import { useCsc } from '@/components/csc-provider';
import { DataTable, type Column } from '@/components/data-table';
import { EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';

interface RosterRow {
  id: string;
  studentNumber: string;
  name: string;
  position: string;
  profile: string;
  committee: string;
  verified: number;
  attended: number;
  compliance: number;
}

export default function RosterPage() {
  const { activeTerm, users, roleAssignments, committees, tasks, events, attendance } = useCsc();

  const termEvents = events.filter((e) => e.academic_term_id === activeTerm.id && e.status !== 'CANCELLED');

  const rows: RosterRow[] = users.map((u) => {
    const assignment = roleAssignments.find((ra) => ra.academic_term_id === activeTerm.id && ra.user_id === u.id);
    const committee = committees.find((c) => c.id === assignment?.committee_id);
    const verified = tasks.filter((t) => t.assigned_to_user_id === u.id && t.status === 'VERIFIED').length;
    const attended = attendance.filter(
      (a) => a.user_id === u.id && (a.status === 'PRESENT' || a.status === 'LATE' || a.status === 'EXCUSED')
    ).length;
    const denominator = termEvents.length || 1;
    return {
      id: u.id,
      studentNumber: u.student_number,
      name: `${u.first_name} ${u.last_name}`,
      position: (assignment as { position?: string } | undefined)?.position ?? 'Member',
      profile: assignment?.profile ?? (u.is_steward ? 'STEWARD' : 'MEMBER'),
      committee: committee?.name ?? 'Governance / All',
      verified,
      attended,
      compliance: Math.round((attended / denominator) * 100),
    };
  });

  const columns: Column<RosterRow>[] = [
    { key: 'student', label: 'Student No.', sortValue: (r) => r.studentNumber, render: (r) => <span className="font-mono text-xs">{r.studentNumber}</span> },
    { key: 'name', label: 'Name', sortValue: (r) => r.name, render: (r) => <span className="font-medium">{r.name}</span> },
    {
      key: 'position',
      label: 'Position / Profile',
      sortValue: (r) => r.position,
      render: (r) => (
        <span>
          {r.position}
          <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-700">{r.profile}</span>
        </span>
      ),
    },
    { key: 'committee', label: 'Committee', sortValue: (r) => r.committee, render: (r) => r.committee },
    { key: 'verified', label: 'Verified Tasks', sortValue: (r) => r.verified, render: (r) => <span className="font-mono text-xs font-semibold text-emerald-800">{r.verified}</span> },
    {
      key: 'standing',
      label: 'Event Standing',
      sortValue: (r) => r.compliance,
      render: (r) => (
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
    <div className="space-y-6">
      <PageHeader
        title="Member Roster & Standing"
        description={`Active-term standing, verified output counts, and event participation for ${activeTerm.name}.`}
      />
      {rows.length === 0 ? (
        <EmptyState title="No members yet" description="Officers appear here once they are added to this term." />
      ) : (
        <DataTable
          rows={rows}
          columns={columns}
          searchPlaceholder="Search name, student no. or committee…"
          searchFilter={(r, q) =>
            r.name.toLowerCase().includes(q) ||
            r.studentNumber.toLowerCase().includes(q) ||
            r.committee.toLowerCase().includes(q)
          }
        />
      )}
    </div>
  );
}
