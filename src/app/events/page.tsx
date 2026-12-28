'use client';

import React, { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  Calendar,
  CheckCircle2,
  FileCheck2,
  MapPin,
  Plus,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import { useCsc } from '@/components/csc-provider';
import { Dialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

function formatEyebrowDate(d: Date): string {
  const weekday = d.toLocaleDateString('en-US', { weekday: 'long' }).toUpperCase();
  const rest = d
    .toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
    .toUpperCase();
  return `${weekday} • ${rest}`;
}

export default function EventsPage() {
  const shouldReduceMotion = useReducedMotion();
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
  const [eyebrowDate] = useState(() => formatEyebrowDate(new Date()));

  const termEvents = events.filter((e) => e.academic_term_id === activeTerm.id);
  const canCreate =
    !isReadOnly && (currentProfile === 'EXEC_BOARD' || currentProfile === 'COMMITTEE_LEAD');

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

  const fadeUp = (delay = 0) =>
    shouldReduceMotion
      ? {}
      : {
          initial: { opacity: 0, y: 8 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.2, delay, ease: 'easeOut' as const },
        };

  return (
    <div className="space-y-8">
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
              Events &amp; Workspaces
            </h1>
            <span className="rounded-[2px] border border-[var(--border-color)] bg-[var(--surface-muted)]/70 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]">
              GATE
            </span>
          </div>
          <p className="font-mono text-xs text-[var(--muted)]">
            Event Dependency Gate: Events remain DRAFT until an Activity Proposal is APPROVED.
          </p>
        </div>
        <span className="font-mono text-[11px] text-[var(--muted)]">
          {termEvents.length} {termEvents.length === 1 ? 'event' : 'events'}
        </span>
      </motion.div>

      {/* Create Draft Event Form */}
      {canCreate && (
        <motion.form
          {...fadeUp(0.04)}
          onSubmit={handleCreate}
          className="glass-panel grid grid-cols-1 gap-2 rounded-[2px] border border-[var(--border-color)] p-3 sm:grid-cols-4"
        >
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="# Event title..."
            className="rounded-[2px] border border-[var(--border-color)] bg-[var(--surface-muted)] px-3 py-1.5 font-mono text-xs text-[var(--foreground)] placeholder:text-[var(--muted)]"
          />
          <input
            type="datetime-local"
            required
            value={eventDate}
            onChange={(e) => setEventDate(e.target.value)}
            className="rounded-[2px] border border-[var(--border-color)] bg-[var(--surface-muted)] px-2.5 py-1.5 font-mono text-xs text-[var(--foreground)]"
          />
          <input
            type="text"
            required
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="# Location..."
            className="rounded-[2px] border border-[var(--border-color)] bg-[var(--surface-muted)] px-3 py-1.5 font-mono text-xs text-[var(--foreground)] placeholder:text-[var(--muted)]"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 rounded-[2px] bg-[var(--accent)] px-3 py-1.5 font-mono text-xs font-semibold text-[var(--accent-foreground)] transition-opacity hover:opacity-90"
          >
            <Plus className="h-3.5 w-3.5" /> Create Draft Event
          </button>
        </motion.form>
      )}

      {/* Gate Error Banner */}
      {gateError && (
        <motion.div
          {...fadeUp(0.06)}
          className="flex items-start gap-2.5 rounded-[2px] border border-red-200 bg-red-50 px-4 py-3 font-mono text-xs text-red-700"
        >
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
          <div className="min-w-0 space-y-0.5">
            <p className="font-semibold uppercase tracking-wider">Action Blocked</p>
            <p>{gateError}</p>
          </div>
        </motion.div>
      )}

      {/* Event Cards */}
      {termEvents.length === 0 ? (
        <div className="glass-panel rounded-[2px] border border-dashed border-[var(--border-color)] p-8 text-center font-mono text-xs text-[var(--muted)]">
          No events recorded for {activeTerm.name}.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {termEvents.map((evt, idx) => {
            const proposal = runningPapers.find(
              (p) => p.event_id === evt.id && p.paper_type === 'ACTIVITY_PROPOSAL'
            );
            const evtAttendance = attendance.filter((a) => a.event_id === evt.id);

            return (
              <motion.div
                key={evt.id}
                {...fadeUp(Math.min(0.08 + idx * 0.03, 0.25))}
                className="glass-panel flex flex-col justify-between space-y-4 rounded-[2px] border border-[var(--border-color)] p-5"
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="truncate text-sm font-semibold text-[var(--foreground)]">
                        {evt.title}
                      </h2>
                      <div className="mt-1.5 flex flex-wrap items-center gap-3 font-mono text-[11px] text-[var(--muted)]">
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
                      className={`shrink-0 rounded-[2px] border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wide ${
                        evt.status === 'SCHEDULED'
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                          : evt.status === 'CANCELLED'
                          ? 'border-red-200 bg-red-50 text-red-700'
                          : 'border-[var(--border-color)] bg-[var(--surface-muted)] text-[var(--foreground)]'
                      }`}
                    >
                      {evt.status}
                    </span>
                  </div>

                  <div className="glass-panel-muted space-y-1 rounded-[2px] border border-[var(--border-color)] p-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-medium text-[var(--muted)]">
                        <FileCheck2 className="h-3.5 w-3.5" />
                        Linked Activity Proposal:
                      </span>
                      <span className="font-mono text-[11px] font-semibold text-[var(--foreground)]">
                        {proposal ? `${proposal.control_number} (${proposal.status})` : 'None'}
                      </span>
                    </div>
                    <p className="font-mono text-[10px] text-[var(--muted)]">
                      Attendance logged: {evtAttendance.length} record(s)
                    </p>
                  </div>
                </div>

                {evt.status === 'DRAFT' && canCreate && (
                  <div className="flex flex-wrap gap-2 border-t border-[var(--border-color)] pt-3">
                    <button
                      type="button"
                      onClick={() => handleSchedule(evt.id)}
                      className="inline-flex items-center gap-1.5 rounded-[2px] bg-[var(--accent)] px-3 py-1.5 font-mono text-xs font-semibold text-[var(--accent-foreground)] transition-opacity hover:opacity-90"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Transition to SCHEDULED
                    </button>
                    <button
                      type="button"
                      onClick={() => setCancelTarget({ id: evt.id, title: evt.title })}
                      className="inline-flex items-center gap-1.5 rounded-[2px] border border-red-200 bg-[var(--surface)] px-3 py-1.5 font-mono text-xs font-semibold text-red-700 transition-colors hover:bg-red-50"
                    >
                      <XCircle className="h-3.5 w-3.5" /> Cancel
                    </button>
                  </div>
                )}
              </motion.div>
            );
          })}
        </div>
      )}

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
        <p className="font-mono text-xs text-[var(--foreground)]">
          &ldquo;{cancelTarget?.title}&rdquo; will be marked cancelled.
        </p>
      </Dialog>
    </div>
  );
}