'use client';

import React, { useState } from 'react';
import { useParams } from 'next/navigation';
import { CheckCircle2, ExternalLink, Plus, ShieldAlert, ShieldCheck, XCircle } from 'lucide-react';
import { useCsc } from '@/components/csc-provider';
import { TaskStatus } from '@/lib/types';
import { Dialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

// Local calendar date as YYYY-MM-DD (toISOString() is UTC and shifts dates for UTC+8 users).
function localDateStr(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const COLUMNS: { status: TaskStatus; label: string }[] = [
  { status: 'TODO', label: 'TODO (0%)' },
  { status: 'IN_PROGRESS', label: 'IN PROGRESS (0%)' },
  { status: 'FOR_REVIEW', label: 'FOR REVIEW (0%)' },
  { status: 'VERIFIED', label: 'VERIFIED (100%)' },
];

export default function CommitteeBoardPage() {
  const params = useParams<{ slug: string }>();
  const {
    committees,
    tasks,
    deliverables,
    users,
    currentUser,
    currentProfile,
    isReadOnly,
    updateTaskStatus,
    addTask,
  } = useCsc();

  const committee = committees.find((c) => c.slug === params.slug);
  const [newTitle, setNewTitle] = useState('');
  const [newDeliverableId, setNewDeliverableId] = useState(deliverables[0]?.id ?? '');
  const [newAssigneeId, setNewAssigneeId] = useState(users[0]?.id ?? '');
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

  if (!committee) {
    return (
      <div className="rounded-lg border border-slate-200 bg-white p-6 text-sm text-slate-600">
        Committee not found.
      </div>
    );
  }

  const committeeTasks = tasks.filter((t) => t.committee_id === committee.id && t.status !== 'CANCELLED');
  const canVerify = currentProfile === 'EXEC_BOARD' || currentProfile === 'COMMITTEE_LEAD';

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || isReadOnly) return;
    setErrorMsg(null);
    const res = await addTask({
      deliverable_id: newDeliverableId || deliverables[0]?.id,
      committee_id: committee.id,
      title: newTitle.trim(),
      description: '',
      assigned_to_user_id: newAssigneeId || currentUser.id,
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
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">{committee.name} Board</h1>
        <p className="text-sm text-slate-500">{committee.description}</p>
      </div>

      {errorMsg && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800 flex items-start gap-2">
          <ShieldAlert className="h-4 w-4 shrink-0 text-red-600 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Add Task Form */}
      <form onSubmit={handleCreateTask} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2 rounded-lg border border-slate-200 bg-white p-3">
        <input
          type="text"
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          disabled={isReadOnly}
          placeholder={`Add task to ${committee.name}...`}
          className="lg:col-span-2 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-black focus:outline-none focus:ring-2 focus:ring-slate-900 disabled:bg-slate-100"
        />
        <select
          value={newDeliverableId}
          onChange={(e) => setNewDeliverableId(e.target.value)}
          disabled={isReadOnly}
          className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-black"
        >
          {deliverables.filter((d) => d.status !== 'CANCELLED').map((d) => (
            <option key={d.id} value={d.id}>
              {d.title}
            </option>
          ))}
        </select>
        <div className="flex gap-2">
          <select
            value={newAssigneeId}
            onChange={(e) => setNewAssigneeId(e.target.value)}
            disabled={isReadOnly}
            aria-label="Assignee"
            className="w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs text-black"
          >
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.first_name} {u.last_name}
              </option>
            ))}
          </select>
          <input
            type="date"
            value={newDueDate}
            onChange={(e) => setNewDueDate(e.target.value)}
            disabled={isReadOnly}
            aria-label="Due date"
            className="rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs text-black"
          />
        </div>
        <button
          type="submit"
          disabled={isReadOnly || !newTitle.trim()}
          className="inline-flex items-center justify-center gap-1.5 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
        >
          <Plus className="h-3.5 w-3.5" /> Add Task
        </button>
      </form>

      {/* Kanban Columns */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {COLUMNS.map((col) => {
          const colTasks = committeeTasks.filter((t) => t.status === col.status);
          return (
            <div key={col.status} className="rounded-lg border border-slate-200 bg-slate-100/70 p-3 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-600">{col.label}</h2>
                <span className="rounded-full bg-white px-2 py-0.5 text-xs font-semibold text-slate-700">
                  {colTasks.length}
                </span>
              </div>

              <div className="space-y-2.5">
                {colTasks.map((task) => {
                  const assignee = users.find((u) => u.id === task.assigned_to_user_id);
                  const draftProof = proofInputs[task.id] ?? task.proof_attachment_url ?? '';
                  const isOverdue = task.due_date && task.status !== 'VERIFIED' && task.due_date < todayStr;
                  const isDueSoon =
                    task.due_date && task.status !== 'VERIFIED' && !isOverdue && task.due_date <= soonStr;
                  const isSelf = task.assigned_to_user_id === currentUser.id;

                  return (
                    <div key={task.id} className="rounded-md border border-slate-200 bg-white p-3 shadow-2xs space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-semibold text-slate-900">{task.title}</p>
                        {!isReadOnly && task.status !== 'VERIFIED' && canVerify && (
                          <button
                            type="button"
                            title="Cancel task"
                            aria-label={`Cancel task: ${task.title}`}
                            onClick={() => setCancelTask({ id: task.id, title: task.title })}
                            className="inline-flex h-11 w-11 items-center justify-center text-slate-500 hover:text-red-600 sm:h-8 sm:w-8"
                          >
                            <XCircle className="h-4 w-4" aria-hidden="true" />
                          </button>
                        )}
                      </div>

                      <div className="text-xs text-slate-500 space-y-0.5">
                        <p>Assignee: {assignee ? `${assignee.first_name} ${assignee.last_name}` : 'Unassigned'}</p>
                        {task.due_date && (
                          <p className="flex items-center gap-1.5">
                            <span>Due: {task.due_date}</span>
                            {isOverdue && (
                              <span className="rounded bg-red-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-red-700">
                                OVERDUE
                              </span>
                            )}
                            {isDueSoon && (
                              <span className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-800">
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
                          className="inline-flex items-center gap-1 text-xs text-blue-600 hover:underline"
                        >
                          View Proof <ExternalLink className="h-3 w-3" />
                        </a>
                      )}

                      {!isReadOnly && task.status !== 'VERIFIED' && (
                        <div className="space-y-2 pt-1 border-t border-slate-100">
                          {task.status === 'TODO' && (
                            <button
                              type="button"
                              onClick={() => handleTransition(task.id, 'IN_PROGRESS')}
                              className="w-full rounded bg-slate-100 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-200"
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
                                className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs text-black"
                              />
                              <button
                                type="button"
                                disabled={!draftProof.trim()}
                                onClick={() => handleTransition(task.id, 'FOR_REVIEW', draftProof.trim())}
                                className="w-full rounded bg-amber-600 px-2 py-1 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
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
                              className="w-full inline-flex items-center justify-center gap-1 rounded bg-emerald-600 px-2 py-1 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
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
                      )}

                      {task.status === 'VERIFIED' && (
                        <div className="flex items-center gap-1 text-xs font-semibold text-emerald-700">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Verified
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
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
        <p className="text-sm text-slate-700">
          &ldquo;{cancelTask?.title}&rdquo; will stop counting toward deliverable readiness.
        </p>
      </Dialog>
    </div>
  );
}
