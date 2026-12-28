'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Plus, QrCode } from 'lucide-react';
import { toast } from 'sonner';
import { useCsc } from '@/components/csc-provider';
import { DataTable, type Column } from '@/components/data-table';
import { EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import { StatusChip } from '@/components/ui/status-chip';
import { createClient } from '@/lib/supabase/client';
import type { EventAttendance } from '@/lib/types';

const STATUS_OPTIONS: EventAttendance['status'][] = ['PRESENT', 'LATE', 'EXCUSED'];

export default function AttendancePage() {
  const { attendance, events, users, runningPapers, currentProfile, isReadOnly, refresh } = useCsc();
  const canEdit =
    !isReadOnly &&
    (currentProfile === 'EXEC_BOARD' ||
      currentProfile === 'SECRETARIAT' ||
      currentProfile === 'STEWARD');

  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [eventId, setEventId] = useState('');
  const [studentNumber, setStudentNumber] = useState('');
  const [status, setStatus] = useState<EventAttendance['status']>('PRESENT');
  const [excusePaperId, setExcusePaperId] = useState('');

  const excusePapers = runningPapers.filter((p) => p.paper_type === 'EXCUSE_LETTER');

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!eventId || !studentNumber.trim()) {
      toast.error('Event and student number are required.');
      return;
    }
    const supabase = createClient();
    if (!supabase) return;
    setSaving(true);
    try {
      const normalizedInput = studentNumber.trim().replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
      const matchedUser = users.find(
        (u) =>
          (u.student_number ?? '').replace(/[^a-zA-Z0-9]/g, '').toLowerCase() === normalizedInput
      );
      const { error } = await supabase.from('event_attendance').insert({
        event_id: eventId,
        user_id: matchedUser?.id ?? null,
        student_number: studentNumber.trim(),
        status,
        linked_excuse_paper_id: excusePaperId || null,
        check_in_time: new Date().toISOString(),
      });
      if (error) {
        toast.error(error.message);
        return;
      }
      toast.success('Attendance record saved.');
      setStudentNumber('');
      setExcusePaperId('');
      setShowForm(false);
      await refresh();
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (id: string, nextStatus: EventAttendance['status']) => {
    const supabase = createClient();
    if (!supabase) return;
    const { error } = await supabase
      .from('event_attendance')
      .update({ status: nextStatus })
      .eq('id', id);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success('Attendance status updated.');
    await refresh();
  };

  const rows = attendance.map((att) => ({
    att,
    eventTitle: events.find((e) => e.id === att.event_id)?.title ?? att.event_id,
    memberName: (() => {
      const normalizedAtt = (att.student_number ?? '').replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
      const user =
        users.find((u) => u.id === att.user_id) ??
        (normalizedAtt
          ? users.find(
              (u) =>
                (u.student_number ?? '').replace(/[^a-zA-Z0-9]/g, '').toLowerCase() === normalizedAtt
            )
          : undefined);
      return user ? `${user.first_name} ${user.last_name}` : 'External / Guest';
    })(),
    excuseNo: runningPapers.find((p) => p.id === att.linked_excuse_paper_id)?.control_number ?? '—',
  }));

  type Row = (typeof rows)[number];
  const columns: Column<Row>[] = [
    {
      key: 'event',
      label: 'Event',
      sortValue: (r) => r.eventTitle,
      render: (r) => <span className="font-medium">{r.eventTitle}</span>,
    },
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
      render: (r) =>
        canEdit ? (
          <select
            value={r.att.status}
            onChange={(e) =>
              handleStatusChange(r.att.id, e.target.value as EventAttendance['status'])
            }
            className="rounded border border-slate-300 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-950"
          >
            {STATUS_OPTIONS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        ) : (
          <StatusChip status={r.att.status as EventAttendance['status']} />
        ),
    },
    {
      key: 'excuse',
      label: 'Excuse Paper',
      render: (r) => <span className="font-mono text-xs">{r.excuseNo}</span>,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <PageHeader
          title="Attendance Records"
          description="Event-level attendance with Excuse Letter control-number verification."
        />
        <div className="flex flex-wrap items-center gap-2">
          {events.find((e) => e.status !== 'CANCELLED') && (
            <Link
              href={`/checkin/${events.find((e) => e.status !== 'CANCELLED')!.id}`}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              <QrCode className="h-3.5 w-3.5" /> Open QR Check-In
            </Link>
          )}
          {canEdit && (
            <button
              type="button"
              onClick={() => setShowForm((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              <Plus className="h-3.5 w-3.5" />
              {showForm ? 'Cancel' : 'Record Attendance'}
            </button>
          )}
        </div>
      </div>

      {showForm && canEdit && (
        <form
          onSubmit={handleAdd}
          className="rounded-lg border border-slate-200 bg-white p-5 grid grid-cols-1 gap-3 sm:grid-cols-4 dark:border-slate-800 dark:bg-slate-900"
        >
          <select
            required
            value={eventId}
            onChange={(e) => setEventId(e.target.value)}
            className="rounded-md border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
          >
            <option value="">Select event...</option>
            {events.map((ev) => (
              <option key={ev.id} value={ev.id}>
                {ev.title}
              </option>
            ))}
          </select>
          <input
            type="text"
            required
            value={studentNumber}
            onChange={(e) => setStudentNumber(e.target.value)}
            placeholder="Student number..."
            className="rounded-md border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
          />
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as EventAttendance['status'])}
            className="rounded-md border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
          >
            {STATUS_OPTIONS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <select
            value={excusePaperId}
            onChange={(e) => setExcusePaperId(e.target.value)}
            className="rounded-md border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
          >
            <option value="">Excuse paper (optional)</option>
            {excusePapers.map((p) => (
              <option key={p.id} value={p.id}>
                {p.control_number} ({p.status})
              </option>
            ))}
          </select>
          <div className="sm:col-span-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save Record'}
            </button>
          </div>
        </form>
      )}

      {rows.length === 0 ? (
        <EmptyState
          title="No attendance recorded yet"
          description="Check-ins appear here after an event opens its QR check-in or when recorded manually."
        />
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
