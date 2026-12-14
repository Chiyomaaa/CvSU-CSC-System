'use client';

import React from 'react';
import { Lock } from 'lucide-react';
import { useCsc } from '@/components/csc-provider';

export default function MinutesPage() {
  const { activeTerm, meetingMinutes, currentProfile, isReadOnly, lockMinute } = useCsc();
  const termMinutes = meetingMinutes.filter((m) => m.academic_term_id === activeTerm.id);
  const canLock = !isReadOnly && (currentProfile === 'EXEC_BOARD' || currentProfile === 'SECRETARIAT');

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Minutes & Resolutions</h1>
        <p className="text-sm text-slate-500">
          Finalized minutes can be locked here. Creating meetings, motions and roll calls arrives in Phase 2.5.
        </p>
      </div>

      <div className="space-y-4">
        {termMinutes.map((m) => (
          <div key={m.id} className="rounded-lg border border-slate-200 bg-white p-5 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-700">
                    {m.meeting_type}
                  </span>
                  <h2 className="font-semibold text-slate-900">{m.session_title}</h2>
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  {new Date(m.meeting_date).toLocaleString()} • {m.location} • Quorum:{' '}
                  {m.quorum_achieved ? 'Achieved' : 'Not Achieved'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span
                  className={`rounded px-2 py-0.5 font-mono text-xs font-semibold ${
                    m.status === 'LOCKED'
                      ? 'bg-slate-900 text-white'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {m.status}
                </span>
                {m.status === 'DRAFT' && canLock && (
                  <button
                    type="button"
                    onClick={() => lockMinute(m.id)}
                    className="inline-flex items-center gap-1 rounded bg-slate-900 px-2.5 py-1 text-xs font-semibold text-white hover:bg-slate-800"
                  >
                    <Lock className="h-3 w-3" /> Lock Record
                  </button>
                )}
              </div>
            </div>
            <p className="rounded-md bg-slate-50 p-3 text-sm text-slate-700 border border-slate-100">
              {m.content_notes}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
