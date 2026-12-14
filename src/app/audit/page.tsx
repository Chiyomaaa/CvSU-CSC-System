'use client';

import React, { useState } from 'react';
import { ShieldAlert, ShieldCheck } from 'lucide-react';
import { useCsc } from '@/components/csc-provider';

export default function AuditLogPage() {
  const { auditLogs, currentProfile, users } = useCsc();
  const canView = currentProfile === 'EXEC_BOARD' || currentProfile === 'STEWARD';
  const [verifyMsg, setVerifyMsg] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);

  const handleVerify = async () => {
    setVerifying(true);
    setVerifyMsg(null);
    const res = await fetch('/api/audit/verify', { method: 'POST' });
    const body = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      checkedCount?: number;
      brokenId?: number;
      reason?: string;
      error?: string;
    };
    if (body.ok) {
      setVerifyMsg(`Integrity verified: ${body.checkedCount} audit row(s) intact.`);
    } else {
      setVerifyMsg(
        body.brokenId
          ? `Broken chain at row #${body.brokenId}: ${body.reason}`
          : body.error ?? 'Verification failed.'
      );
    }
    setVerifying(false);
  };

  if (!canView) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 p-6 text-sm text-red-800 flex items-start gap-3">
        <ShieldAlert className="h-5 w-5 shrink-0 text-red-600 mt-0.5" />
        <div>
          <p className="font-semibold">Access Denied</p>
          <p className="mt-1">
            The Immutable Audit Log is viewable strictly by Executive Board and System Stewards.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Immutable Audit Log</h1>
          <p className="text-sm text-slate-500">
            Append-only system state snapshots. SQL UPDATE and DELETE operations are blocked by trigger.
          </p>
        </div>
        <button
          type="button"
          disabled={verifying}
          onClick={handleVerify}
          className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
        >
          <ShieldCheck className="h-4 w-4" />
          {verifying ? 'Verifying...' : 'Verify Integrity'}
        </button>
      </div>

      {verifyMsg && (
        <div className="rounded-md border border-slate-200 bg-white p-3 text-xs font-semibold text-slate-800">
          {verifyMsg}
        </div>
      )}

      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 bg-slate-50 font-semibold uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">ID</th>
              <th className="px-4 py-3">Timestamp</th>
              <th className="px-4 py-3">Table</th>
              <th className="px-4 py-3">Action</th>
              <th className="px-4 py-3">Actor</th>
              <th className="px-4 py-3">State Diff</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 font-mono">
            {auditLogs.map((log) => {
              const actor = users.find((u) => u.id === log.performed_by_auth_id);
              return (
                <tr key={log.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 text-slate-500">#{log.id}</td>
                  <td className="px-4 py-3 text-slate-600">{new Date(log.timestamp).toLocaleString()}</td>
                  <td className="px-4 py-3 font-semibold text-slate-900">{log.table_name}</td>
                  <td className="px-4 py-3">
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 font-semibold text-slate-700">
                      {log.action}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-700">
                    {actor ? `${actor.first_name} ${actor.last_name}` : log.performed_by_auth_id ?? 'System'}
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {JSON.stringify(log.new_state)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
