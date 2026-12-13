'use client';

import React from 'react';
import { ExternalLink } from 'lucide-react';
import { useCsc } from '@/components/csc-provider';

export default function RunningPapersPage() {
  const { activeTerm, runningPapers, currentProfile, isReadOnly, advancePaperStatus } = useCsc();
  const termPapers = runningPapers.filter((p) => p.academic_term_id === activeTerm.id);

  const canSecReview = !isReadOnly && (currentProfile === 'SECRETARIAT' || currentProfile === 'EXEC_BOARD');
  const canExecApprove = !isReadOnly && currentProfile === 'EXEC_BOARD';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Running Papers & Templates</h1>
        <p className="text-sm text-slate-500">
          Control-numbered registry: DRAFT → FOR_SEC_REVIEW → FOR_EXEC_SIGN → APPROVED
        </p>
      </div>

      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Control No.</th>
              <th className="px-4 py-3">Type</th>
              <th className="px-4 py-3">Title</th>
              <th className="px-4 py-3">Document</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Routing</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {termPapers.map((p) => (
              <tr key={p.id} className="hover:bg-slate-50">
                <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-800">{p.control_number}</td>
                <td className="px-4 py-3 font-mono text-xs text-slate-600">{p.paper_type}</td>
                <td className="px-4 py-3 font-medium text-slate-900">{p.title}</td>
                <td className="px-4 py-3 text-xs">
                  <a
                    href={p.google_doc_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-blue-600 hover:underline"
                  >
                    Google Doc <ExternalLink className="h-3 w-3" />
                  </a>
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`rounded px-2 py-0.5 font-mono text-[11px] font-semibold ${
                      p.status === 'APPROVED'
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {p.status}
                  </span>
                </td>
                <td className="px-4 py-3 text-xs space-x-2">
                  {p.status === 'DRAFT' && !isReadOnly && (
                    <button
                      type="button"
                      onClick={() => advancePaperStatus(p.id, 'FOR_SEC_REVIEW')}
                      className="rounded bg-slate-900 px-2 py-1 font-semibold text-white"
                    >
                      Submit to Sec
                    </button>
                  )}
                  {p.status === 'FOR_SEC_REVIEW' && canSecReview && (
                    <button
                      type="button"
                      onClick={() => advancePaperStatus(p.id, 'FOR_EXEC_SIGN')}
                      className="rounded bg-blue-600 px-2 py-1 font-semibold text-white"
                    >
                      Endorse to Exec
                    </button>
                  )}
                  {p.status === 'FOR_EXEC_SIGN' && canExecApprove && (
                    <button
                      type="button"
                      onClick={() => advancePaperStatus(p.id, 'APPROVED')}
                      className="rounded bg-emerald-600 px-2 py-1 font-semibold text-white"
                    >
                      Approve
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
