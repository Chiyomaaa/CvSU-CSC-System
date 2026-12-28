'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  CheckCircle2,
  ExternalLink,
  LayoutGrid,
  List,
  Plus,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { useCsc } from '@/components/csc-provider';
import { TaskStatus } from '@/lib/types';
import { Dialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { CommitteeExclusiveTools } from '@/components/committee-exclusive-tools';

function localDateStr(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const HOP = {
  y: [0, 6, -78, -10, 0, 0],
  scaleX: [1, 1.1, 0.92, 0.98, 1.12, 1],
  scaleY: [1, 0.86, 1.1, 1.02, 0.86, 1],
  rotate: [0, -2, 5, 2, -1, 0],
};

const COLUMNS: {
  status: TaskStatus;
  label: string;
  columnClass: string;
  dotClass: string;
  cardTintClass: string;
}[] = [
  {
    status: 'TODO',
    label: 'Backlog (0%)',
    columnClass: 'border-[var(--border-color)] bg-[var(--surface-muted)]/80',
    dotClass: 'bg-slate-400',
    cardTintClass: 'border-[var(--border-color)] bg-[var(--surface)]',
  },
  {
    status: 'IN_PROGRESS',
    label: 'In Progress (0%)',
    columnClass: 'border-blue-100 bg-blue-50/40 dark:border-blue-900/40 dark:bg-blue-50/30',
    dotClass: 'bg-blue-500',
    cardTintClass: 'border-blue-100 bg-[var(--surface)] dark:border-blue-900/50',
  },
  {
    status: 'FOR_REVIEW',
    label: 'Review (0%)',
    columnClass: 'border-amber-100 bg-amber-50/45 dark:border-amber-900/40 dark:bg-amber-50/30',
    dotClass: 'bg-amber-500',
    cardTintClass: 'border-amber-100 bg-[var(--surface)] dark:border-amber-900/50',
  },
  {
    status: 'VERIFIED',
    label: 'Done (100%)',
    columnClass: 'border-emerald-100 bg-emerald-50/45 dark:border-emerald-900/40 dark:bg-emerald-50/30',
    dotClass: 'bg-emerald-500',
    cardTintClass: 'border-emerald-100 bg-[var(--surface)] dark:border-emerald-900/50',
  },
];

export default function CommitteeBoardPage() {
  const params = useParams<{ slug: string }>();
  const shouldReduceMotion = useReducedMotion();
  const {
    committees,
    tasks,
    deliverables,
    users,
    roleAssignments,
    activeTerm,
    currentUser,
    currentProfile,
    isReadOnly,
    updateTaskStatus,
    addTask,
  } = useCsc();

  const committee = committees.find((c) => c.slug === params.slug);
  const [viewMode, setViewMode] = useState<'board' | 'list'>('board');
  const [justMovedId, setJustMovedId] = useState<string | null>(null);
  const hopTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [newTitle, setNewTitle] = useState('');
  const [newDeliverableId, setNewDeliverableId] = useState(deliverables[0]?.id ?? '');
  const [newAssigneeId, setNewAssigneeId] = useState('');
  const [newDueDate, setNewDueDate] = useState('');
  const [proofInputs, setProofInputs] = useState<Record<string, string>>({});
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [cancelTask, setCancelTask] = useState<{ id: string; title: string } | null>(null);
  const [todayStr] = useState(() => localDateStr(new Date()));
  const [soonStr] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 3);
    return localDateStr(d);
  });

  useEffect(() => {
    return () => {
      if (hopTimerRef.current) clearTimeout(hopTimerRef.current);
    };
  }, []);

  if (!committee) {
    return (
      <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface)] p-6 text-sm text-[var(--muted)]">
        Committee not found.
      </div>
    );
  }

  const committeeTasks = tasks.filter(
    (t) => t.committee_id === committee.id && t.status !== 'CANCELLED'
  );
  const canVerify = currentProfile === 'EXEC_BOARD' || currentProfile === 'COMMITTEE_LEAD';

  const termAssignments = roleAssignments.filter(
    (ra) => ra.academic_term_id === activeTerm.id
  );
  const committeeMemberIds = new Set(
    termAssignments
      .filter((ra) => ra.committee_id === committee.id)
      .map((ra) => ra.user_id)
  );
  const execBoardIds = new Set(
    termAssignments
      .filter((ra) => ra.profile === 'EXEC_BOARD')
      .map((ra) => ra.user_id)
  );

  const byName = (a: (typeof users)[number], b: (typeof users)[number]) =>
    `${a.first_name} ${a.last_name}`.localeCompare(`${b.first_name} ${b.last_name}`);

  const assignableUsers = users.filter(
    (u) => !u.is_steward && !(u.student_number ?? '').startsWith('TEST-')
  );
  const committeeMembers = assignableUsers
    .filter((u) => committeeMemberIds.has(u.id))
    .sort(byName);
  const execBoardMembers = assignableUsers
    .filter((u) => execBoardIds.has(u.id) && !committeeMemberIds.has(u.id))
    .sort(byName);
  const eligibleAssignees = [...committeeMembers, ...execBoardMembers];
  const effectiveAssigneeId = eligibleAssignees.some((u) => u.id === newAssigneeId)
    ? newAssigneeId
    : eligibleAssignees[0]?.id ?? '';

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || isReadOnly) return;
    setErrorMsg(null);
    const res = await addTask({
      deliverable_id: newDeliverableId || deliverables[0]?.id,
      committee_id: committee.id,
      title: newTitle.trim(),
      description: '',
      assigned_to_user_id: effectiveAssigneeId || null,
      proof_attachment_url: null,
      status: 'TODO',
      due_date: newDueDate || null,
    });
    if (!res.ok) {
      setErrorMsg(res.error ?? 'Could not add task.');
    } else {
      setNewTitle('');
      setNewDueDate('');
    }
  };

  const handleTransition = async (taskId: string, status: TaskStatus, proofUrl?: string) => {
    setErrorMsg(null);
    const res = await updateTaskStatus(taskId, status, proofUrl);
    if (!res.ok) {
      setErrorMsg(res.error ?? 'Action blocked.');
      return;
    }
    if (status !== 'CANCELLED') {
      setJustMovedId(taskId);
      if (hopTimerRef.current) clearTimeout(hopTimerRef.current);
      hopTimerRef.current = setTimeout(() => setJustMovedId(null), 1000);
    }
  };

  const renderTaskActions = (task: (typeof committeeTasks)[number]) => {
    const draftProof = proofInputs[task.id] ?? task.proof_attachment_url ?? '';
    const isSelf = task.assigned_to_user_id === currentUser.id;

    if (task.status === 'VERIFIED') {
      return (
        <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
          <CheckCircle2 className="h-3.5 w-3.5" /> Verified
        </div>
      );
    }

    if (isReadOnly) return null;

    return (
      <div className="space-y-2 border-t border-[var(--border-color)] pt-2">
        {task.status === 'TODO' && (
          <button
            type="button"
            onClick={() => handleTransition(task.id, 'IN_PROGRESS')}
            className="w-full rounded-lg bg-[var(--surface-muted)] px-2.5 py-1.5 text-xs font-medium text-[var(--foreground)] transition-colors hover:bg-[var(--border-color)]"
          >
            Start Work
          </button>
        )}

        {(task.status === 'TODO' || task.status === 'IN_PROGRESS') && (
          <div className="space-y-1.5">
            <input
              type="url"
              value={draftProof}
              onChange={(e) =>
                setProofInputs((prev) => ({ ...prev, [task.id]: e.target.value }))
              }
              placeholder="https://drive.google.com/..."
              className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--surface-muted)] px-2.5 py-1.5 text-xs text-[var(--foreground)]"
            />
            <button
              type="button"
              disabled={!draftProof.trim()}
              onClick={() => handleTransition(task.id, 'FOR_REVIEW', draftProof.trim())}
              className="w-full rounded-lg bg-amber-600 px-2.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-amber-700 disabled:opacity-50"
            >
              Submit Proof for Review
            </button>
          </div>
        )}

        {task.status === 'FOR_REVIEW' && (
          <button
            type="button"
            disabled={!canVerify || isSelf}
            onClick={() => handleTransition(task.id, 'VERIFIED')}
            className="inline-flex w-full items-center justify-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-50"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            {isSelf
              ? 'Cannot verify own task'
              : canVerify
              ? 'Verify (100%)'
              : 'Lead/Exec Sign-off Required'}
          </button>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--foreground)]">
            {committee.name} Board
          </h1>
          <p className="mt-0.5 text-sm text-[var(--muted)]">{committee.description}</p>
        </div>

        {/* View Toggle Pill */}
        <div
          role="group"
          aria-label="Task view mode"
          data-tour="board-switcher"
          className="inline-flex items-center rounded-full border border-[var(--border-color)] bg-[var(--surface)] p-1"
        >
          {(
            [
              { id: 'board', label: 'Board', icon: LayoutGrid },
              { id: 'list', label: 'List', icon: List },
            ] as const
          ).map((mode) => {
            const Icon = mode.icon;
            const active = viewMode === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                aria-pressed={active}
                onClick={() => setViewMode(mode.id)}
                className={`relative z-10 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                  active ? 'text-[var(--accent-foreground)]' : 'text-[var(--muted)] hover:text-[var(--foreground)]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="board-view-pill"
                    transition={
                      shouldReduceMotion
                        ? { duration: 0 }
                        : { type: 'spring', stiffness: 420, damping: 32 }
                    }
                    className="absolute inset-0 -z-10 rounded-full bg-[var(--accent)]"
                  />
                )}
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                {mode.label}
              </button>
            );
          })}
        </div>
      </div>

      {errorMsg && (
        <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Add Task Form */}
      <form
        onSubmit={handleCreateTask}
        data-tour="add-task-form"
        className="grid grid-cols-1 gap-2 rounded-2xl border border-[var(--border-color)] bg-[var(--surface)] p-3 shadow-xs sm:grid-cols-2 lg:grid-cols-5"
      >
        <input
          type="text"
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          disabled={isReadOnly}
          placeholder={`Add task to ${committee.name}...`}
          className="rounded-lg border border-[var(--border-color)] bg-[var(--surface-muted)] px-3 py-1.5 text-sm text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--focus)] disabled:opacity-60 lg:col-span-2"
        />
        <select
          value={newDeliverableId}
          onChange={(e) => setNewDeliverableId(e.target.value)}
          disabled={isReadOnly}
          className="rounded-lg border border-[var(--border-color)] bg-[var(--surface-muted)] px-2.5 py-1.5 text-xs text-[var(--foreground)]"
        >
          {deliverables
            .filter((d) => d.status !== 'CANCELLED')
            .map((d) => (
              <option key={d.id} value={d.id}>
                {d.title}
              </option>
            ))}
        </select>
        <div className="flex gap-2">
          <select
            value={effectiveAssigneeId}
            onChange={(e) => setNewAssigneeId(e.target.value)}
            disabled={isReadOnly}
            aria-label="Assignee"
            className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--surface-muted)] px-2 py-1.5 text-xs text-[var(--foreground)]"
          >
            {committeeMembers.map((u) => (
              <option key={u.id} value={u.id}>
                {u.first_name} {u.last_name}
              </option>
            ))}
            {execBoardMembers.length > 0 && (
              <optgroup label="Exec Board">
                {execBoardMembers.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.first_name} {u.last_name}
                  </option>
                ))}
              </optgroup>
            )}
          </select>
          <input
            type="date"
            value={newDueDate}
            onChange={(e) => setNewDueDate(e.target.value)}
            disabled={isReadOnly}
            aria-label="Due date"
            className="rounded-lg border border-[var(--border-color)] bg-[var(--surface-muted)] px-2 py-1.5 text-xs text-[var(--foreground)]"
          />
        </div>
        <button
          type="submit"
          disabled={isReadOnly || !newTitle.trim()}
          className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-foreground)] transition-opacity hover:opacity-90 disabled:opacity-50"
        >
          <Plus className="h-3.5 w-3.5" /> Add Task
        </button>
      </form>

      {viewMode === 'board' ? (
        /* Kanban View */
        <div data-tour="board-columns" className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          {COLUMNS.map((col) => {
            const colTasks = committeeTasks.filter((t) => t.status === col.status);
            return (
              <div
                key={col.status}
                className={`space-y-3 rounded-2xl border p-3 ${col.columnClass}`}
              >
                <div className="flex items-center justify-between px-1">
                  <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--foreground)]">
                    <span className={`h-2 w-2 rounded-full ${col.dotClass}`} aria-hidden="true" />
                    {col.label}
                  </h2>
                  <span className="rounded-full bg-[var(--surface)] px-2 py-0.5 font-mono text-xs font-semibold text-[var(--foreground)] shadow-2xs">
                    {colTasks.length}
                  </span>
                </div>

                <div className="space-y-2.5">
                  <AnimatePresence initial={false}>
                    {colTasks.map((task) => {
                      const assignee = users.find((u) => u.id === task.assigned_to_user_id);
                      const isOverdue =
                        task.due_date && task.status !== 'VERIFIED' && task.due_date < todayStr;
                      const isDueSoon =
                        task.due_date &&
                        task.status !== 'VERIFIED' &&
                        !isOverdue &&
                        task.due_date <= soonStr;
                      const justMoved = justMovedId === task.id;

                      return (
                        <motion.div
                          key={task.id}
                          layout={!shouldReduceMotion}
                          initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
                          animate={
                            justMoved && !shouldReduceMotion
                              ? { opacity: 1, ...HOP }
                              : { opacity: 1, scale: 1, y: 0, rotate: 0, scaleX: 1, scaleY: 1 }
                          }
                          exit={{ opacity: 0, scale: shouldReduceMotion ? 1 : 0.95 }}
                          transition={
                            shouldReduceMotion
                              ? { duration: 0.15 }
                              : justMoved
                              ? { duration: 0.95 }
                              : { duration: 0.22 }
                          }
                          className={`space-y-2.5 rounded-xl border p-3.5 shadow-xs ${col.cardTintClass} ${
                            justMoved ? 'relative z-20 shadow-lg ring-2 ring-[var(--primary)]/40' : ''
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-sm font-semibold text-[var(--foreground)]">
                              {task.title}
                            </p>
                            {!isReadOnly && task.status !== 'VERIFIED' && canVerify && (
                              <button
                                type="button"
                                title="Cancel task"
                                aria-label={`Cancel task: ${task.title}`}
                                onClick={() => setCancelTask({ id: task.id, title: task.title })}
                                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--muted)] transition-colors hover:bg-red-50 hover:text-red-600 sm:h-7 sm:w-7"
                              >
                                <XCircle className="h-4 w-4" aria-hidden="true" />
                              </button>
                            )}
                          </div>

                          <div className="space-y-1 text-xs text-[var(--muted)]">
                            <p>
                              Assignee:{' '}
                              <span className="font-medium text-[var(--foreground)]">
                                {assignee ? `${assignee.first_name} ${assignee.last_name}` : 'Unassigned'}
                              </span>
                            </p>
                            {task.due_date && (
                              <p className="flex flex-wrap items-center gap-1.5">
                                <span>Due: {task.due_date}</span>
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
                              </p>
                            )}
                          </div>

                          {task.proof_attachment_url && (
                            <a
                              href={task.proof_attachment_url}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-xs text-[var(--primary)] hover:underline"
                            >
                              View Proof <ExternalLink className="h-3 w-3" />
                            </a>
                          )}

                          {renderTaskActions(task)}
                        </motion.div>
                      );
                    })}
                  </AnimatePresence>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* List View Fallback */
        <div className="divide-y divide-[var(--border-color)] overflow-hidden rounded-2xl border border-[var(--border-color)] bg-[var(--surface)] shadow-xs">
          {committeeTasks.length === 0 ? (
            <p className="p-6 text-center text-sm text-[var(--muted)]">
              No active tasks in this committee.
            </p>
          ) : (
            committeeTasks.map((task) => {
              const assignee = users.find((u) => u.id === task.assigned_to_user_id);
              const isOverdue =
                task.due_date && task.status !== 'VERIFIED' && task.due_date < todayStr;
              const isDueSoon =
                task.due_date &&
                task.status !== 'VERIFIED' &&
                !isOverdue &&
                task.due_date <= soonStr;

              return (
                <div
                  key={task.id}
                  className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-[var(--foreground)]">
                        {task.title}
                      </span>
                      <span className="rounded-full bg-[var(--surface-muted)] px-2 py-0.5 font-mono text-[10px] font-semibold text-[var(--foreground)]">
                        {task.status}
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
                      {assignee ? `${assignee.first_name} ${assignee.last_name}` : 'Unassigned'}
                      {task.due_date ? ` - Due ${task.due_date}` : ''}
                    </p>
                  </div>
                  <div className="w-full shrink-0 sm:w-64">{renderTaskActions(task)}</div>
                </div>
              );
            })
          )}
        </div>
      )}

      <CommitteeExclusiveTools
        committeeSlug={committee.slug}
        committeeId={committee.id}
        committeeName={committee.name}
      />

      <Dialog
        open={cancelTask !== null}
        onClose={() => setCancelTask(null)}
        title="Cancel task?"
        footer={
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="secondary" onClick={() => setCancelTask(null)}>
              Keep task
            </Button>
            <Button
              variant="danger"
              onClick={async () => {
                if (!cancelTask) return;
                const id = cancelTask.id;
                setCancelTask(null);
                await handleTransition(id, 'CANCELLED');
              }}
            >
              Cancel task
            </Button>
          </div>
        }
      >
        <p className="text-sm text-[var(--foreground)]">
          &ldquo;{cancelTask?.title}&rdquo; will stop counting toward deliverable readiness.
        </p>
      </Dialog>
    </div>
  );
}
