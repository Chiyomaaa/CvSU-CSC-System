'use client';

import React from 'react';
import { useCsc } from '@/components/csc-provider';

export default function AttendancePage() {
  const { attendance, events, users, runningPapers } = useCsc();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Attendance Records</h1>
        <p className="text-sm text-slate-500">
          Event-level attendance matrices with Excuse Letter control-number verification.
        </p>
      </div>

      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Event</th>
              <th className="px-4 py-3">Student No.</th>
              <th className="px-4 py-3">Member</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Linked Excuse Paper</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {attendance.map((att) => {
              const evt = events.find((e) => e.id === att.event_id);
              const user = users.find((u) => u.id === att.user_id);
              const excuse = runningPapers.find((p) => p.id === att.linked_excuse_paper_id);
              return (
                <tr key={att.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-medium text-slate-900">{evt?.title ?? att.event_id}</td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-600">{att.student_number}</td>
                  <td className="px-4 py-3 text-slate-800">
                    {user ? `${user.first_name} ${user.last_name}` : 'External / Guest'}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded px-2 py-0.5 font-mono text-[11px] font-semibold ${
                        att.status === 'PRESENT'
                          ? 'bg-emerald-100 text-emerald-800'
                          : att.status === 'EXCUSED'
                          ? 'bg-blue-100 text-blue-800'
                          : att.status === 'LATE'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-red-100 text-red-800'
                      }`}
                    >
                      {att.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-600">
                    {excuse ? excuse.control_number : '—'}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
