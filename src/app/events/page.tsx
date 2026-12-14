'use client';

import React, { useState } from 'react';
import { Calendar, CheckCircle2, FileCheck2, MapPin, ShieldAlert } from 'lucide-react';
import { useCsc } from '@/components/csc-provider';

export default function EventsPage() {
  const { activeTerm, events, runningPapers, attendance, isReadOnly, scheduleEvent } = useCsc();
  const [gateError, setGateError] = useState<string | null>(null);

  const termEvents = events.filter((e) => e.academic_term_id === activeTerm.id);

  const handleSchedule = async (eventId: string) => {
    const res = await scheduleEvent(eventId);
    if (!res.ok) {
      setGateError(res.error ?? 'Cannot schedule event.');
    } else {
      setGateError(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Events & Workspaces</h1>
        <p className="text-sm text-slate-500">
          Event Dependency Gate: Events remain DRAFT until an Activity Proposal is APPROVED.
        </p>
      </div>

      {gateError && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800 flex items-start gap-2.5">
          <ShieldAlert className="h-5 w-5 shrink-0 text-red-600 mt-0.5" />
          <div>
            <p className="font-semibold">Event Dependency Gate Blocked</p>
            <p>{gateError}</p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {termEvents.map((evt) => {
          const proposal = runningPapers.find(
            (p) => p.event_id === evt.id && p.paper_type === 'ACTIVITY_PROPOSAL'
          );
          const evtAttendance = attendance.filter((a) => a.event_id === evt.id);

          return (
            <div key={evt.id} className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-semibold text-slate-900">{evt.title}</h2>
                  <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5" />
                      {new Date(evt.event_date).toLocaleDateString()}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5" />
                      {evt.location}
                    </span>
                  </div>
                </div>
                <span
                  className={`rounded px-2 py-0.5 font-mono text-xs font-semibold ${
                    evt.status === 'SCHEDULED'
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {evt.status}
                </span>
              </div>

              <div className="rounded-md border border-slate-100 bg-slate-50 p-3 text-xs space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-slate-700 inline-flex items-center gap-1.5">
                    <FileCheck2 className="h-3.5 w-3.5" />
                    Linked Activity Proposal:
                  </span>
                  <span className="font-mono font-semibold text-slate-900">
                    {proposal ? `${proposal.control_number} (${proposal.status})` : 'None'}
                  </span>
                </div>
                <p className="text-slate-500">
                  Attendance logged: {evtAttendance.length} record(s)
                </p>
              </div>

              {evt.status === 'DRAFT' && !isReadOnly && (
                <button
                  type="button"
                  onClick={() => handleSchedule(evt.id)}
                  className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" /> Transition to SCHEDULED
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
