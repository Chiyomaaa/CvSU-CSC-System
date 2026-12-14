'use client';

import React from 'react';
import { useCsc } from '@/components/csc-provider';
import { DataTable, type Column } from '@/components/data-table';
import { EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import { StatusChip } from '@/components/ui/status-chip';
import type { EventAttendance } from '@/lib/types';

export default function AttendancePage() {
  const { attendance, events, users, runningPapers } = useCsc();

  const rows = attendance.map((att) => ({
    att,
    eventTitle: events.find((e) => e.id === att.event_id)?.title ?? att.event_id,
    memberName: (() => {
      const user = users.find((u) => u.id === att.user_id);
      return user ? `${user.first_name} ${user.last_name}` : 'External / Guest';
    })(),
    excuseNo: runningPapers.find((p) => p.id === att.linked_excuse_paper_id)?.control_number ?? '—',
  }));

  type Row = (typeof rows)[number];
  const columns: Column<Row>[] = [
    { key: 'event', label: 'Event', sortValue: (r) => r.eventTitle, render: (r) => <span className="font-medium">{r.eventTitle}</span> },
    {
      key: 'student',
      label: 'Student No.',
      sortValue: (r) => r.att.student_number,
      render: (r) => <span className="font-mono text-xs">{r.att.student_number}</span>,
    },
    { key: 'member', label: 'Member', sortValue: (r) => r.memberName, render: (r) => r.memberName },
    {
      key: 'status',
      label: 'Status',
      sortValue: (r) => r.att.status,
      render: (r) => <StatusChip status={r.att.status as EventAttendance['status']} />,
    },
    { key: 'excuse', label: 'Excuse Paper', render: (r) => <span className="font-mono text-xs">{r.excuseNo}</span> },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Attendance Records"
        description="Event-level attendance with Excuse Letter control-number verification."
      />
      {rows.length === 0 ? (
        <EmptyState title="No attendance recorded yet" description="Check-ins appear here after an event opens its QR check-in." />
      ) : (
        <DataTable
          rows={rows}
          columns={columns}
          searchPlaceholder="Search by event, student no. or name…"
          searchFilter={(r, q) =>
            r.eventTitle.toLowerCase().includes(q) ||
            r.att.student_number.toLowerCase().includes(q) ||
            r.memberName.toLowerCase().includes(q)
          }
        />
      )}
    </div>
  );
}
