'use client';

import { Dialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import React, { useState } from 'react';
import Link from 'next/link';
import { motion, useReducedMotion } from 'motion/react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  ExternalLink,
  Plus,
  Printer,
} from 'lucide-react';
import { useCsc } from '@/components/csc-provider';
import { computeDeliverableReadiness, computeObjectiveProgress } from '@/lib/progress';
import { CountUpNumber, RadialGauge } from '@/components/dashboard-motion';

function localDateStr(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function attentionBadgeClass(badge: string): string {
  if (badge === 'OVERDUE') {
    return 'bg-red-100 text-red-700';
  }
  if (badge === 'DUE SOON') {
    return 'bg-amber-100 text-amber-800';
  }
  return 'bg-[var(--surface-muted)] text-[var(--foreground)] border border-[var(--border-color)]';
}

export default function DashboardPage() {
  const shouldReduceMotion = useReducedMotion();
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
  const activeTasks = tasks.filter((t) => t.status !== 'CANCELLED');
  const myTasks = activeTasks.filter((t) => t.assigned_to_user_id === currentUser.id);
  const pendingReviewCount = tasks.filter((t) => t.status === 'FOR_REVIEW').length;
  const verifiedTasksCount = tasks.filter((t) => t.status === 'VERIFIED').length;
  const scheduledEventsCount = events.filter(
    (e) => e.academic_term_id === activeTerm.id && e.status === 'SCHEDULED'
  ).length;
  const completionPct =
    activeTasks.length > 0 ? Math.round((verifiedTasksCount / activeTasks.length) * 100) : 0;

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
          label: `Sign paper: ${p.control_number} - ${p.title}`,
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
          label: `Review paper: ${p.control_number} - ${p.title}`,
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

  const fadeUp = (delay = 0) =>
    shouldReduceMotion
      ? {}
      : {
          initial: { opacity: 0, y: 12 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.25, delay, ease: 'easeOut' as const },
        };

  return (
    <div className="space-y-6">
      {/* Needs My Attention: first on every screen size, for every role (UI-10). */}
      <motion.section {...fadeUp(0)} aria-labelledby="attention-heading" className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 id="attention-heading" className="text-base font-semibold text-[var(--foreground)]">
            Needs My Attention
          </h2>
          {attentionItems.length > 0 && (
            <span className="rounded-full bg-[var(--surface-muted)] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[var(--muted)]">
              {attentionItems.length} pending
            </span>
          )}
        </div>
        <div className="divide-y divide-[var(--border-color)] overflow-hidden rounded-2xl border border-[var(--border-color)] bg-[var(--surface)] shadow-xs">
          {attentionItems.length === 0 ? (
            <p className="p-4 text-sm text-[var(--muted)]">Nothing waiting on you.</p>
          ) : (
            attentionItems.map((item, idx) => (
              <div
                key={idx}
                className="flex flex-wrap items-center justify-between gap-3 p-3.5 text-sm"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${attentionBadgeClass(
                      item.badge
                    )}`}
                  >
                    {item.badge}
                  </span>
                  <span className="truncate font-medium text-[var(--foreground)]">{item.label}</span>
                </div>
                <Link
                  href={item.href}
                  className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--border-color)] px-3 py-1 text-xs font-medium text-[var(--foreground)] transition-colors hover:bg-[var(--surface-muted)]"
                >
                  Review <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
            ))
          )}
        </div>
      </motion.section>

      {/* Page Header */}
      <motion.div
        {...fadeUp(0.05)}
        className="flex flex-wrap items-center justify-between gap-4"
      >
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-[var(--foreground)]">
              Executive & Execution Dashboard
            </h1>
            <span
              className={`rounded-full px-2.5 py-0.5 font-mono text-xs font-semibold ${
                activeTerm.is_frozen
                  ? 'bg-amber-100 text-amber-800'
                  : 'bg-emerald-100 text-emerald-800'
              }`}
            >
              {activeTerm.is_frozen ? 'FROZEN' : activeTerm.is_active ? 'ACTIVE' : 'INACTIVE'}
            </span>
          </div>
          <p className="mt-0.5 text-sm text-[var(--muted)]">
            Bottom-up progress rollups for {activeTerm.name} ({activeTerm.short_code})
          </p>
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 rounded-full border border-[var(--border-color)] bg-[var(--surface)] px-4 py-2 text-xs font-semibold text-[var(--foreground)] transition-colors hover:bg-[var(--surface-muted)] print:hidden"
        >
          <Printer className="h-4 w-4" /> Print Accomplishment Summary
        </button>
      </motion.div>

      {/* Pinned Term Bulletin */}
      <motion.div
        {...fadeUp(0.08)}
        className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface)] p-4 shadow-xs"
      >
        <div className="flex items-start gap-3">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[var(--primary)]" />
          <div className="text-sm">
            <p className="font-semibold text-[var(--foreground)]">Term Bulletin - {activeTerm.name}</p>
            <p className="mt-0.5 text-[var(--muted)]">
              {isReadOnly
                ? 'This academic term is FROZEN. All records are permanently read-only.'
                : 'Evidence-gated workflow active: tasks require a valid Google Drive/Docs proof URL before review, and events require an APPROVED Activity Proposal before scheduling.'}
            </p>
          </div>
        </div>
      </motion.div>

      {/* KPI Strip: Dark Hero Stat Card + Light/Surface Stat Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <motion.div
          {...fadeUp(0.1)}
          className="flex items-center justify-between gap-4 rounded-2xl border border-neutral-800 bg-neutral-950 p-5 text-white shadow-sm sm:col-span-2 lg:col-span-1"
        >
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
              Task Completion
            </p>
            <p className="mt-2 text-3xl font-bold tracking-tight">
              <CountUpNumber value={verifiedTasksCount} />
              <span className="ml-1 text-base font-medium text-neutral-400">
                / {activeTasks.length}
              </span>
            </p>
            <p className="mt-1 text-xs text-neutral-400">Verified tasks</p>
          </div>
          <RadialGauge percent={completionPct} />
        </motion.div>

        <motion.div
          {...fadeUp(0.14)}
          className="flex flex-col justify-between rounded-2xl border border-[var(--border-color)] bg-[var(--surface)] p-5 shadow-xs"
        >
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">
            My Active Tasks
          </p>
          <p className="mt-2 text-3xl font-bold tracking-tight text-[var(--foreground)]">
            <CountUpNumber value={myTasks.length} />
          </p>
          <p className="mt-1 text-xs text-[var(--muted)]">Assigned to you</p>
        </motion.div>

        <motion.div
          {...fadeUp(0.18)}
          className="flex flex-col justify-between rounded-2xl border border-[var(--border-color)] bg-[var(--surface)] p-5 shadow-xs"
        >
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">
            Awaiting Review
          </p>
          <p className="mt-2 text-3xl font-bold tracking-tight text-amber-600">
            <CountUpNumber value={pendingReviewCount} />
          </p>
          <p className="mt-1 text-xs text-[var(--muted)]">Tasks in review queue</p>
        </motion.div>

        <motion.div
          {...fadeUp(0.22)}
          className="flex flex-col justify-between rounded-2xl border border-[var(--border-color)] bg-[var(--surface)] p-5 shadow-xs"
        >
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">
            Scheduled Events
          </p>
          <p className="mt-2 text-3xl font-bold tracking-tight text-[var(--foreground)]">
            <CountUpNumber value={scheduledEventsCount} />
          </p>
          <p className="mt-1 text-xs text-[var(--muted)]">Active term calendar</p>
        </motion.div>
      </div>

      {/* Term Objectives Roll-Up */}
      <motion.section {...fadeUp(0.24)} className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-lg font-semibold text-[var(--foreground)]">
            Term Objectives Roll-Up (v_objective_progress)
          </h2>
          <span className="text-xs text-[var(--muted)]">
            Formula: (Verified Deliverables / Non-Cancelled Deliverables) x 100
          </span>
        </div>

        {actionError && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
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
            className="grid grid-cols-1 gap-2 rounded-2xl border border-[var(--border-color)] bg-[var(--surface)] p-3 sm:grid-cols-3"
          >
            <input
              type="text"
              required
              value={objTitle}
              onChange={(e) => setObjTitle(e.target.value)}
              placeholder="New term objective title..."
              className="rounded-lg border border-[var(--border-color)] bg-[var(--surface-muted)] px-3 py-1.5 text-sm text-[var(--foreground)]"
            />
            <input
              type="text"
              value={objDesc}
              onChange={(e) => setObjDesc(e.target.value)}
              placeholder="Description (optional)..."
              className="rounded-lg border border-[var(--border-color)] bg-[var(--surface-muted)] px-3 py-1.5 text-sm text-[var(--foreground)]"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-foreground)] transition-opacity hover:opacity-90"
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
            className="grid grid-cols-1 gap-2 rounded-2xl border border-[var(--border-color)] bg-[var(--surface)] p-3 sm:grid-cols-4"
          >
            <select
              value={delObjId || termObjectives[0]?.id}
              onChange={(e) => setDelObjId(e.target.value)}
              className="rounded-lg border border-[var(--border-color)] bg-[var(--surface-muted)] px-2.5 py-1.5 text-xs text-[var(--foreground)]"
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
              className="rounded-lg border border-[var(--border-color)] bg-[var(--surface-muted)] px-2.5 py-1.5 text-xs text-[var(--foreground)]"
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
              className="rounded-lg border border-[var(--border-color)] bg-[var(--surface-muted)] px-3 py-1.5 text-sm text-[var(--foreground)]"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[var(--border-color)] bg-[var(--surface)] px-3 py-1.5 text-xs font-semibold text-[var(--foreground)] transition-colors hover:bg-[var(--surface-muted)]"
            >
              <Plus className="h-3.5 w-3.5" /> Add Deliverable
            </button>
          </form>
        )}

        {termObjectives.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--border-color)] bg-[var(--surface)] p-6 text-center text-sm text-[var(--muted)]">
            No objectives recorded for {activeTerm.name}.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {termObjectives.map((obj) => {
              const prog = computeObjectiveProgress(obj, deliverables);
              const objDeliverables = deliverables.filter((d) => d.objective_id === obj.id);

              return (
                <div
                  key={obj.id}
                  className="space-y-4 rounded-2xl border border-[var(--border-color)] bg-[var(--surface)] p-5 shadow-xs"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-semibold text-[var(--foreground)]">{obj.title}</h3>
                      <p className="mt-1 text-xs text-[var(--muted)]">{obj.description}</p>
                    </div>
                    <div className="shrink-0 text-right">
                      <span className="rounded-full bg-[var(--surface-muted)] px-2.5 py-1 font-mono text-xs font-bold text-[var(--foreground)]">
                        {prog.completionPercentage}%
                      </span>
                      <p className="mt-1 text-[10px] text-[var(--muted)]">
                        {prog.verifiedDeliverables}/{prog.totalDeliverables} verified
                      </p>
                    </div>
                  </div>

                  <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--surface-muted)]">
                    <motion.div
                      initial={shouldReduceMotion ? false : { width: 0 }}
                      animate={{ width: `${prog.completionPercentage}%` }}
                      transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.6, ease: 'easeOut' }}
                      className="h-full rounded-full bg-[var(--primary)]"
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
                          className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-color)] bg-[var(--surface-muted)] px-3 py-2 text-xs"
                        >
                          <div className="min-w-0 pr-2">
                            <p className="truncate font-medium text-[var(--foreground)]">{del.title}</p>
                            <p className="text-[var(--muted)]">
                              {com?.name} -{' '}
                              {awaitingExec
                                ? '100% ready - awaiting Exec verification'
                                : `Readiness: ${readiness.readinessPercent}% (${readiness.verifiedCount}/${readiness.activeCount} tasks)`}
                            </p>
                          </div>
                          <span
                            className={`shrink-0 rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold ${
                              del.status === 'VERIFIED'
                                ? 'bg-emerald-100 text-emerald-800'
                                : awaitingExec || del.status === 'FOR_VERIFICATION'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-[var(--border-color)] text-[var(--foreground)]'
                            }`}
                          >
                            {del.status}
                          </span>
                          {!isReadOnly &&
                            currentProfile === 'EXEC_BOARD' &&
                            del.status !== 'VERIFIED' &&
                            del.status !== 'CANCELLED' && (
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
      </motion.section>

      {/* My Focus Queue */}
      <motion.section {...fadeUp(0.28)} className="space-y-3">
        <h2 className="text-lg font-semibold text-[var(--foreground)]">
          My Focus - {currentUser.first_name} {currentUser.last_name}
        </h2>
        <div className="divide-y divide-[var(--border-color)] overflow-hidden rounded-2xl border border-[var(--border-color)] bg-[var(--surface)] shadow-xs">
          {myTasks.length === 0 ? (
            <p className="p-4 text-sm text-[var(--muted)]">No active tasks assigned to you.</p>
          ) : (
            myTasks.map((task) => {
              const com = committees.find((c) => c.id === task.committee_id);
              const isOverdue =
                task.due_date && task.status !== 'VERIFIED' && task.due_date < todayStr;
              const isDueSoon =
                task.due_date &&
                task.status !== 'VERIFIED' &&
                task.due_date >= todayStr &&
                task.due_date <= soonStr;

              return (
                <div
                  key={task.id}
                  className="flex flex-wrap items-center justify-between gap-3 p-4"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {task.status === 'VERIFIED' ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      ) : (
                        <Clock className="h-4 w-4 text-[var(--muted)]" />
                      )}
                      <span className="text-sm font-medium text-[var(--foreground)]">
                        {task.title}
                      </span>
                      {isOverdue && (
                        <span className="rounded-full bg-red-100 px-2 py-0.5 font-mono text-[10px] font-bold text-red-700">
                          OVERDUE
                        </span>
                      )}
                      {isDueSoon && (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-800">
                          DUE SOON
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[var(--muted)]">
                      {com?.name} {task.due_date ? `- Due ${task.due_date}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {task.proof_attachment_url && (
                      <a
                        href={task.proof_attachment_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-[var(--primary)] hover:underline"
                      >
                        Proof <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                    <Link
                      href={`/committees/${com?.slug ?? 'media-event'}`}
                      className="inline-flex items-center gap-1 rounded-full border border-[var(--border-color)] px-3 py-1 text-xs font-medium text-[var(--foreground)] transition-colors hover:bg-[var(--surface-muted)]"
                    >
                      Open Board <ArrowRight className="h-3 w-3" />
                    </Link>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </motion.section>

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
        <p className="text-sm text-[var(--foreground)]">
          &ldquo;{cancelTarget?.title}&rdquo; will be excluded from objective progress. Its tasks stop counting toward readiness.
        </p>
      </Dialog>
    </div>
  );
}
