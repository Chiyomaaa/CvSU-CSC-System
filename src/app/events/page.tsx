'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Calendar, CheckCircle2, FileCheck2, MapPin, Plus, QrCode, ShieldAlert, XCircle } from 'lucide-react';
import { useCsc } from '@/components/csc-provider';
import { Dialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

export default function EventsPage() {
  const {
    activeTerm,
    events,
    runningPapers,
    attendance,
    currentProfile,
    isReadOnly,
    addEvent,
    scheduleEvent,
    cancelEvent,
  } = useCsc();
  const [gateError, setGateError] = useState<string | null>(null);
  const [cancelTarget, setCancelTarget] = useState<{ id: string; title: string } | null>(null);
  const [title, setTitle] = useState('');
  const [eventDate, setEventDate] = useState('');
  const [location, setLocation] = useState('');

  const termEvents = events.filter((e) => e.academic_term_id === activeTerm.id);
  const canCreate = !isReadOnly && (currentProfile === 'EXEC_BOARD' || currentProfile === 'COMMITTEE_LEAD');

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !eventDate || !location.trim()) return;
    setGateError(null);
    const res = await addEvent(title, eventDate, location);
    if (!res.ok) {
      setGateError(res.error ?? 'Could not create event.');
    } else {
      setTitle('');
      setEventDate('');
      setLocation('');
    }
  };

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

      {canCreate && (
        <form onSubmit={handleCreate} className="grid grid-cols-1 sm:grid-cols-4 gap-2 rounded-lg border border-slate-200 bg-white p-3">
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Event title..."
            className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-black"
          />
          <input
            type="datetime-local"
            required
            value={eventDate}
            onChange={(e) => setEventDate(e.target.value)}
            className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs text-black"
          />
          <input
            type="text"
            required
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="Location..."
            className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-black"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
          >
            <Plus className="h-3.5 w-3.5" /> Create Draft Event
          </button>
        </form>
      )}

      {gateError && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800 flex items-start gap-2.5">
          <ShieldAlert className="h-5 w-5 shrink-0 text-red-600 mt-0.5" />
          <div>
            <p className="font-semibold">Action Blocked</p>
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
                      : evt.status === 'CANCELLED'
                      ? 'bg-red-100 text-red-800'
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

              <div className="flex flex-wrap gap-2">
                {evt.status !== 'CANCELLED' && (
                  <Link
                    href={`/checkin/${evt.id}`}
                    className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                  >
                    <QrCode className="h-3.5 w-3.5" /> Open Check-In Page
                  </Link>
                )}
                {evt.status === 'DRAFT' && canCreate && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleSchedule(evt.id)}
                      className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Transition to SCHEDULED
                    </button>
                    <button
                      type="button"
                      onClick={() => setCancelTarget({ id: evt.id, title: evt.title })}
                      className="inline-flex items-center gap-1.5 rounded-md border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50"
                    >
                      <XCircle className="h-3.5 w-3.5" /> Cancel
                    </button>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
      <Dialog
        open={cancelTarget !== null}
        onClose={() => setCancelTarget(null)}
        title="Cancel event?"
        footer={
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="secondary" onClick={() => setCancelTarget(null)}>
              Keep event
            </Button>
            <Button
              variant="danger"
              onClick={async () => {
                if (!cancelTarget) return;
                const id = cancelTarget.id;
                setCancelTarget(null);
                await cancelEvent(id);
              }}
            >
              Cancel event
            </Button>
          </div>
        }
      >
        <p className="text-sm text-slate-700">&ldquo;{cancelTarget?.title}&rdquo; will be marked cancelled.</p>
      </Dialog>
    </div>
  );
}
