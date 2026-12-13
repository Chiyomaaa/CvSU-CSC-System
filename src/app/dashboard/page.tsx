'use client';

import React from 'react';
import Link from 'next/link';
import { AlertCircle, ArrowRight, CheckCircle2, Clock, ExternalLink, Printer } from 'lucide-react';
import { useCsc } from '@/components/csc-provider';
import { computeDeliverableReadiness, computeObjectiveProgress } from '@/lib/progress';

export default function DashboardPage() {
  const {
    activeTerm,
    currentUser,
    objectives,
    deliverables,
    tasks,
    committees,
    events,
    isReadOnly,
  } = useCsc();

  const termObjectives = objectives.filter((o) => o.academic_term_id === activeTerm.id);
  const myTasks = tasks.filter((t) => t.assigned_to_user_id === currentUser.id && t.status !== 'CANCELLED');
  const pendingReviewCount = tasks.filter((t) => t.status === 'FOR_REVIEW').length;
  const verifiedTasksCount = tasks.filter((t) => t.status === 'VERIFIED').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Executive & Execution Dashboard
          </h1>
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
            <p className="font-semibold text-slate-900">
              Term Bulletin — {activeTerm.name}
            </p>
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
        <h2 className="text-lg font-semibold text-slate-900">
          Term Objectives Roll-Up (v_objective_progress)
        </h2>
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
                    <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 font-mono text-xs font-bold text-slate-800">
                      {prog.completionPercentage}%
                    </span>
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
                      return (
                        <div
                          key={del.id}
                          className="flex items-center justify-between rounded-md border border-slate-100 bg-slate-50 px-3 py-2 text-xs"
                        >
                          <div className="min-w-0 pr-2">
                            <p className="font-medium text-slate-800 truncate">{del.title}</p>
                            <p className="text-slate-500">
                              {com?.name} • Readiness: {readiness.readinessPercent}% ({readiness.verifiedCount}/
                              {readiness.activeCount} tasks)
                            </p>
                          </div>
                          <span
                            className={`shrink-0 rounded px-2 py-0.5 font-mono text-[10px] font-semibold ${
                              del.status === 'VERIFIED'
                                ? 'bg-emerald-100 text-emerald-800'
                                : del.status === 'FOR_VERIFICATION'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-slate-200 text-slate-700'
                            }`}
                          >
                            {del.status}
                          </span>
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
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900">
            My Focus — {currentUser.first_name} {currentUser.last_name}
          </h2>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white divide-y divide-slate-100">
          {myTasks.length === 0 ? (
            <p className="p-4 text-sm text-slate-500">No active tasks assigned to you.</p>
          ) : (
            myTasks.map((task) => {
              const com = committees.find((c) => c.id === task.committee_id);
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
    </div>
  );
}
