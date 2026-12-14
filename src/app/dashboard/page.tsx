'use client';

import { Dialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import React, { useState } from 'react';
import Link from 'next/link';
import { AlertCircle, ArrowRight, CheckCircle2, Clock, ExternalLink, Plus, Printer } from 'lucide-react';
import { useCsc } from '@/components/csc-provider';
import { computeDeliverableReadiness, computeObjectiveProgress } from '@/lib/progress';


// Local calendar date as YYYY-MM-DD. toISOString() is UTC, which shifts the date for UTC+8 users.
function localDateStr(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export default function DashboardPage() {
  const {
    activeTerm,
    currentUser,
    currentProfile,
    objectives,
    deliverables,
    tasks,
    committees,
    events,
    runningPapers,
    financeLedger,
    isReadOnly,
    addObjective,
    addDeliverable,
    cancelDeliverable,
  } = useCsc();

  const [objTitle, setObjTitle] = useState('');
  const [objDesc, setObjDesc] = useState('');
  const [delObjId, setDelObjId] = useState('');
  const [delComId, setDelComId] = useState('');
  const [delTitle, setDelTitle] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);
  const [cancelTarget, setCancelTarget] = useState<{ id: string; title: string } | null>(null);

  const termObjectives = objectives.filter((o) => o.academic_term_id === activeTerm.id);
  const myTasks = tasks.filter((t) => t.assigned_to_user_id === currentUser.id && t.status !== 'CANCELLED');
  const pendingReviewCount = tasks.filter((t) => t.status === 'FOR_REVIEW').length;
  const verifiedTasksCount = tasks.filter((t) => t.status === 'VERIFIED').length;

  const attentionItems: { label: string; href: string; badge: string }[] = [];
  if (currentProfile === 'EXEC_BOARD' || currentProfile === 'COMMITTEE_LEAD') {
    tasks
      .filter((t) => t.status === 'FOR_REVIEW' && t.assigned_to_user_id !== currentUser.id)
      .forEach((t) => {
        const com = committees.find((c) => c.id === t.committee_id);
        attentionItems.push({
          label: `Verify task: ${t.title}`,
          href: `/committees/${com?.slug ?? 'media-event'}`,
          badge: 'TASK REVIEW',
        });
      });
  }
  if (currentProfile === 'EXEC_BOARD') {
    runningPapers
      .filter((p) => p.status === 'FOR_EXEC_SIGN' && p.submitted_by_user_id !== currentUser.id)
      .forEach((p) =>
        attentionItems.push({
          label: `Sign paper: ${p.control_number} — ${p.title}`,
          href: '/secretariat/papers',
          badge: 'EXEC SIGN',
        })
      );
    financeLedger
      .filter((f) => f.status === 'PENDING' && f.recorded_by_user_id !== currentUser.id)
      .forEach((f) =>
        attentionItems.push({
          label: `Approve finance entry: ${f.description}`,
          href: '/finance',
          badge: 'FINANCE',
        })
      );
  }
  if (currentProfile === 'SECRETARIAT') {
    runningPapers
      .filter((p) => p.status === 'FOR_SEC_REVIEW')
      .forEach((p) =>
        attentionItems.push({
          label: `Review paper: ${p.control_number} — ${p.title}`,
          href: '/secretariat/papers',
          badge: 'SEC REVIEW',
        })
      );
  }

  const now = new Date();
  const todayStr = localDateStr(now);
  const soonStr = localDateStr(new Date(now.getTime() + 3 * 86400000));
  myTasks
    .filter((t) => t.due_date && t.status !== 'VERIFIED' && t.due_date >= todayStr && t.due_date <= soonStr)
    .forEach((t) => {
      const com = committees.find((c) => c.id === t.committee_id);
      attentionItems.push({
        label: `Due by ${t.due_date}: ${t.title}`,
        href: `/committees/${com?.slug ?? 'media-event'}`,
        badge: 'DUE SOON',
      });
    });
  myTasks
    .filter((t) => t.due_date && t.status !== 'VERIFIED' && t.due_date < todayStr)
    .forEach((t) => {
      const com = committees.find((c) => c.id === t.committee_id);
      attentionItems.push({
        label: `My overdue task: ${t.title} (due ${t.due_date})`,
        href: `/committees/${com?.slug ?? 'media-event'}`,
        badge: 'OVERDUE',
      });
    });

  const canCreateObjective = !isReadOnly && currentProfile === 'EXEC_BOARD';
  const canCreateDeliverable =
    !isReadOnly && (currentProfile === 'EXEC_BOARD' || currentProfile === 'COMMITTEE_LEAD');

  return (
    <div className="space-y-6">
      {/* Needs My Attention: first on every screen size, for every role (UI-10). */}
      <section aria-labelledby="attention-heading" className="space-y-3">
        <h2 id="attention-heading" className="text-lg font-semibold text-slate-900">
          Needs My Attention
        </h2>
        <div className="rounded-lg border border-slate-200 bg-white divide-y divide-slate-100">
          {attentionItems.length === 0 ? (
            <p className="p-4 text-sm text-slate-500">Nothing waiting on you.</p>
          ) : (
            attentionItems.map((item, idx) => (
              <div key={idx} className="flex items-center justify-between gap-3 p-3.5 text-sm">
                <div className="flex items-center gap-2.5">
                  <span className="rounded bg-amber-100 px-2 py-0.5 font-mono text-[10px] font-semibold text-amber-800">
                    {item.badge}
                  </span>
                  <span className="font-medium text-slate-900">{item.label}</span>
                </div>
                <Link
                  href={item.href}
                  className="inline-flex items-center gap-1 rounded border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Review <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
            ))
          )}
        </div>
      </section>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Executive & Execution Dashboard
            </h1>
            <span
              className={`rounded px-2 py-0.5 font-mono text-xs font-semibold ${
                activeTerm.is_frozen
                  ? 'bg-amber-100 text-amber-800'
                  : 'bg-emerald-100 text-emerald-800'
              }`}
            >
              {activeTerm.is_frozen ? 'FROZEN' : activeTerm.is_active ? 'ACTIVE' : 'INACTIVE'}
            </span>
          </div>
          <p className="text-sm text-slate-500">
            Bottom-up progress rollups for {activeTerm.name} ({activeTerm.short_code})
          </p>
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 print:hidden"
        >
          <Printer className="h-4 w-4" /> Print Accomplishment Summary
        </button>
      </div>

      {/* Pinned Term Bulletin */}
      <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex items-start gap-3">
          <AlertCircle className="h-5 w-5 text-slate-700 mt-0.5 shrink-0" />
          <div className="text-sm">
            <p className="font-semibold text-slate-900">Term Bulletin — {activeTerm.name}</p>
            <p className="text-slate-600 mt-0.5">
              {isReadOnly
                ? 'This academic term is FROZEN. All records are permanently read-only.'
                : 'Evidence-gated workflow active: tasks require a valid Google Drive/Docs proof URL before review, and events require an APPROVED Activity Proposal before scheduling.'}
            </p>
          </div>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500 uppercase">My Active Tasks</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">{myTasks.length}</p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500 uppercase">Awaiting Review</p>
          <p className="mt-1 text-2xl font-bold text-amber-600">{pendingReviewCount}</p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500 uppercase">Verified Tasks</p>
          <p className="mt-1 text-2xl font-bold text-emerald-600">{verifiedTasksCount}</p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500 uppercase">Scheduled Events</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">
            {events.filter((e) => e.academic_term_id === activeTerm.id && e.status === 'SCHEDULED').length}
          </p>
        </div>
      </div>


      {/* Term Objectives Roll-Up */}
      <section className="space-y-4">
        <div className="flex items-baseline justify-between">
          <h2 className="text-lg font-semibold text-slate-900">
            Term Objectives Roll-Up (v_objective_progress)
          </h2>
          <span className="text-xs text-slate-500">
            Formula: (Verified Deliverables / Non-Cancelled Deliverables) × 100
          </span>
        </div>

        {actionError && (
          <div className="rounded-md border border-red-200 bg-red-50 p-3 text-xs text-red-800">
            {actionError}
          </div>
        )}

        {canCreateObjective && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setActionError(null);
              const res = await addObjective(objTitle, objDesc);
              if (!res.ok) setActionError(res.error ?? 'Could not create objective.');
              else {
                setObjTitle('');
                setObjDesc('');
              }
            }}
            className="grid grid-cols-1 sm:grid-cols-3 gap-2 rounded-lg border border-slate-200 bg-white p-3"
          >
            <input
              type="text"
              required
              value={objTitle}
              onChange={(e) => setObjTitle(e.target.value)}
              placeholder="New term objective title..."
              className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-black"
            />
            <input
              type="text"
              value={objDesc}
              onChange={(e) => setObjDesc(e.target.value)}
              placeholder="Description (optional)..."
              className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-black"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
            >
              <Plus className="h-3.5 w-3.5" /> Add Objective
            </button>
          </form>
        )}

        {canCreateDeliverable && termObjectives.length > 0 && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setActionError(null);
              const res = await addDeliverable(
                delObjId || termObjectives[0].id,
                delComId || committees[0]?.id,
                delTitle,
                ''
              );
              if (!res.ok) setActionError(res.error ?? 'Could not create deliverable.');
              else setDelTitle('');
            }}
            className="grid grid-cols-1 sm:grid-cols-4 gap-2 rounded-lg border border-slate-200 bg-white p-3"
          >
            <select
              value={delObjId || termObjectives[0]?.id}
              onChange={(e) => setDelObjId(e.target.value)}
              className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-black"
            >
              {termObjectives.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.title}
                </option>
              ))}
            </select>
            <select
              value={delComId || committees[0]?.id}
              onChange={(e) => setDelComId(e.target.value)}
              className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-black"
            >
              {committees.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <input
              type="text"
              required
              value={delTitle}
              onChange={(e) => setDelTitle(e.target.value)}
              placeholder="New deliverable title..."
              className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-black"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              <Plus className="h-3.5 w-3.5" /> Add Deliverable
            </button>
          </form>
        )}
        {termObjectives.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500">
            No objectives recorded for {activeTerm.name}.
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {termObjectives.map((obj) => {
              const prog = computeObjectiveProgress(obj, deliverables);
              const objDeliverables = deliverables.filter((d) => d.objective_id === obj.id);

              return (
                <div key={obj.id} className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-semibold text-slate-900">{obj.title}</h3>
                      <p className="text-xs text-slate-500 mt-1">{obj.description}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="rounded-full bg-slate-100 px-2.5 py-1 font-mono text-xs font-bold text-slate-800">
                        {prog.completionPercentage}%
                      </span>
                      <p className="text-[10px] text-slate-500 mt-1">
                        {prog.verifiedDeliverables}/{prog.totalDeliverables} verified
                      </p>
                    </div>
                  </div>

                  <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full bg-slate-900 transition-all"
                      style={{ width: `${prog.completionPercentage}%` }}
                    />
                  </div>

                  <div className="space-y-2 pt-1">
                    {objDeliverables.map((del) => {
                      const readiness = computeDeliverableReadiness(del.id, tasks);
                      const com = committees.find((c) => c.id === del.committee_id);
                      const awaitingExec =
                        readiness.readinessPercent === 100 && del.status !== 'VERIFIED';

                      return (
                        <div
                          key={del.id}
                          className="flex items-center justify-between rounded-md border border-slate-100 bg-slate-50 px-3 py-2 text-xs"
                        >
                          <div className="min-w-0 pr-2">
                            <p className="font-medium text-slate-800 truncate">{del.title}</p>
                            <p className="text-slate-500">
                              {com?.name} •{' '}
                              {awaitingExec
                                ? '100% ready — awaiting Exec verification'
                                : `Readiness: ${readiness.readinessPercent}% (${readiness.verifiedCount}/${readiness.activeCount} tasks)`}
                            </p>
                          </div>
                          <span
                            className={`shrink-0 rounded px-2 py-0.5 font-mono text-[10px] font-semibold ${
                              del.status === 'VERIFIED'
                                ? 'bg-emerald-100 text-emerald-800'
                                : awaitingExec || del.status === 'FOR_VERIFICATION'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-slate-200 text-slate-700'
                            }`}
                          >
                            {del.status}
                          </span>
                          {!isReadOnly && currentProfile === 'EXEC_BOARD' && del.status !== 'VERIFIED' && del.status !== 'CANCELLED' && (
                            <Button
                              variant="secondary"
                              className="min-h-[44px] px-2.5 py-1 text-xs sm:min-h-0"
                              onClick={() => setCancelTarget({ id: del.id, title: del.title })}
                            >
                              Cancel
                            </Button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* My Focus Queue */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-slate-900">
          My Focus — {currentUser.first_name} {currentUser.last_name}
        </h2>
        <div className="rounded-lg border border-slate-200 bg-white divide-y divide-slate-100">
          {myTasks.length === 0 ? (
            <p className="p-4 text-sm text-slate-500">No active tasks assigned to you.</p>
          ) : (
            myTasks.map((task) => {
              const com = committees.find((c) => c.id === task.committee_id);
              const isOverdue =
                task.due_date && task.status !== 'VERIFIED' && task.due_date < todayStr;

              return (
                <div key={task.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      {task.status === 'VERIFIED' ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      ) : (
                        <Clock className="h-4 w-4 text-slate-400" />
                      )}
                      <span className="font-medium text-sm text-slate-900">{task.title}</span>
                      {isOverdue && (
                        <span className="rounded bg-red-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-red-700">
                          OVERDUE
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500">
                      {com?.name} {task.due_date ? `• Due ${task.due_date}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {task.proof_attachment_url && (
                      <a
                        href={task.proof_attachment_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-blue-600 hover:underline"
                      >
                        Proof <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                    <Link
                      href={`/committees/${com?.slug ?? 'media-event'}`}
                      className="inline-flex items-center gap-1 rounded border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      Open Board <ArrowRight className="h-3 w-3" />
                    </Link>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>
      <Dialog
        open={cancelTarget !== null}
        onClose={() => setCancelTarget(null)}
        title="Cancel deliverable?"
        footer={
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="secondary" onClick={() => setCancelTarget(null)}>
              Keep deliverable
            </Button>
            <Button
              variant="danger"
              onClick={async () => {
                if (!cancelTarget) return;
                const res = await cancelDeliverable(cancelTarget.id);
                setCancelTarget(null);
                if (!res.ok) setActionError(res.error ?? 'Could not cancel the deliverable.');
              }}
            >
              Cancel deliverable
            </Button>
          </div>
        }
      >
        <p className="text-sm text-slate-700">
          &ldquo;{cancelTarget?.title}&rdquo; will be excluded from objective progress. Its tasks stop counting toward readiness.
        </p>
      </Dialog>
    </div>
  );
}
