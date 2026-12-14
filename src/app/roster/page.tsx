'use client';

import React from 'react';
import { useCsc } from '@/components/csc-provider';

export default function RosterPage() {
  const { activeTerm, users, roleAssignments, committees, tasks, events, attendance } = useCsc();

  const termEvents = events.filter((e) => e.academic_term_id === activeTerm.id && e.status !== 'CANCELLED');

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Member Roster & Standing</h1>
        <p className="text-sm text-slate-500">
          Active-term standing, verified output counts, and event participation rates for {activeTerm.name}.
        </p>
      </div>

      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Student No.</th>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Position / Profile</th>
              <th className="px-4 py-3">Committee</th>
              <th className="px-4 py-3">Verified Tasks</th>
              <th className="px-4 py-3">Event Standing</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {users.map((u) => {
              const assignment = roleAssignments.find(
                (ra) => ra.academic_term_id === activeTerm.id && ra.user_id === u.id
              );
              const committee = committees.find((c) => c.id === assignment?.committee_id);
              const verifiedCount = tasks.filter(
                (t) => t.assigned_to_user_id === u.id && t.status === 'VERIFIED'
              ).length;
              const attendedCount = attendance.filter(
                (a) =>
                  a.user_id === u.id &&
                  (a.status === 'PRESENT' || a.status === 'LATE' || a.status === 'EXCUSED')
              ).length;
              const totalEvents = termEvents.length || 1;
              const compliance = Math.round((attendedCount / totalEvents) * 100);

              return (
                <tr key={u.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-mono text-xs text-slate-600">{u.student_number}</td>
                  <td className="px-4 py-3 font-medium text-slate-900">
                    {u.first_name} {u.last_name}
                  </td>
                  <td className="px-4 py-3">
                    <span className="font-medium text-slate-800">
                      {(assignment as { position?: string } | undefined)?.position ?? 'Member'}
                    </span>
                    <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-600">
                      {assignment?.profile ?? (u.is_steward ? 'STEWARD' : 'MEMBER')}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{committee?.name ?? 'Governance / All'}</td>
                  <td className="px-4 py-3 font-mono text-xs font-semibold text-emerald-700">
                    {verifiedCount}
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <span className="font-semibold text-slate-800">{compliance}%</span>{' '}
                    <span className="text-slate-500">
                      ({attendedCount}/{termEvents.length} Events)
                    </span>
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
