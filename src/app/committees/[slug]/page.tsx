'use client';

import React, { useState } from 'react';
import { useParams } from 'next/navigation';
import { CheckCircle2, ExternalLink, Plus, ShieldCheck } from 'lucide-react';
import { useCsc } from '@/components/csc-provider';
import { TaskStatus } from '@/lib/types';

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
    currentProfile,
    isReadOnly,
    updateTaskStatus,
    addTask,
  } = useCsc();

  const committee = committees.find((c) => c.slug === params.slug);
  const [newTitle, setNewTitle] = useState('');
  const [newDeliverableId, setNewDeliverableId] = useState(deliverables[0]?.id ?? '');
  const [proofInputs, setProofInputs] = useState<Record<string, string>>({});

  if (!committee) {
    return (
      <div className="rounded-lg border border-slate-200 bg-white p-6 text-sm text-slate-600">
        Committee not found.
      </div>
    );
  }

  const committeeTasks = tasks.filter((t) => t.committee_id === committee.id && t.status !== 'CANCELLED');
  const canVerify = currentProfile === 'EXEC_BOARD' || currentProfile === 'COMMITTEE_LEAD';

  const handleCreateTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || isReadOnly) return;
    addTask({
      deliverable_id: newDeliverableId || deliverables[0]?.id,
      committee_id: committee.id,
      title: newTitle.trim(),
      description: 'Created from committee board',
      assigned_to_user_id: users[0]?.id ?? null,
      proof_attachment_url: null,
      status: 'TODO',
      due_date: null,
    });
    setNewTitle('');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">{committee.name} Board</h1>
        <p className="text-sm text-slate-500">{committee.description}</p>
      </div>

      {/* Add Task Form */}
      <form onSubmit={handleCreateTask} className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-white p-3">
        <input
          type="text"
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          disabled={isReadOnly}
          placeholder={`Add atomic task to ${committee.name}...`}
          className="flex-1 min-w-56 rounded-md border border-slate-300 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900 disabled:bg-slate-100"
        />
        <select
          value={newDeliverableId}
          onChange={(e) => setNewDeliverableId(e.target.value)}
          disabled={isReadOnly}
          className="rounded-md border border-slate-300 px-2.5 py-1.5 text-xs text-slate-700"
        >
          {deliverables.map((d) => (
            <option key={d.id} value={d.id}>
              {d.title}
            </option>
          ))}
        </select>
        <button
          type="submit"
          disabled={isReadOnly || !newTitle.trim()}
          className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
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

                  return (
                    <div key={task.id} className="rounded-md border border-slate-200 bg-white p-3 shadow-2xs space-y-2.5">
                      <p className="text-sm font-semibold text-slate-900">{task.title}</p>
                      <p className="text-xs text-slate-500">
                        Assignee: {assignee ? `${assignee.first_name} ${assignee.last_name}` : 'Unassigned'}
                      </p>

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
                              onClick={() => updateTaskStatus(task.id, 'IN_PROGRESS')}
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
                                className="w-full rounded border border-slate-300 px-2 py-1 text-xs"
                              />
                              <button
                                type="button"
                                disabled={!draftProof.trim()}
                                onClick={() => updateTaskStatus(task.id, 'FOR_REVIEW', draftProof.trim())}
                                className="w-full rounded bg-amber-600 px-2 py-1 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
                              >
                                Submit Proof for Review
                              </button>
                            </div>
                          )}

                          {task.status === 'FOR_REVIEW' && (
                            <button
                              type="button"
                              disabled={!canVerify}
                              onClick={() => updateTaskStatus(task.id, 'VERIFIED')}
                              className="w-full inline-flex items-center justify-center gap-1 rounded bg-emerald-600 px-2 py-1 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                            >
                              <ShieldCheck className="h-3.5 w-3.5" />
                              {canVerify ? 'Verify (100%)' : 'Lead/Exec Sign-off Required'}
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
    </div>
  );
}
