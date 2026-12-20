'use client';

import React, { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ShieldAlert, ShieldCheck } from 'lucide-react';
import { useCsc } from '@/components/csc-provider';

export default function AuditLogPage() {
  const shouldReduceMotion = useReducedMotion();
  const { auditLogs, currentProfile, users } = useCsc();
  const canView = currentProfile === 'EXEC_BOARD' || currentProfile === 'STEWARD';
  const [verifyMsg, setVerifyMsg] = useState<string | null>(null);
  const [verifyOk, setVerifyOk] = useState<boolean | null>(null);
  const [verifying, setVerifying] = useState(false);

  const handleVerify = async () => {
    setVerifying(true);
    setVerifyMsg(null);
    setVerifyOk(null);
    const res = await fetch('/api/audit/verify', { method: 'POST' });
    const body = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      checkedCount?: number;
      brokenId?: number;
      reason?: string;
      error?: string;
    };
    if (body.ok) {
      setVerifyOk(true);
      setVerifyMsg(`Integrity verified: ${body.checkedCount} audit row(s) intact.`);
    } else {
      setVerifyOk(false);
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
      <div className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-800">
        <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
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
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--foreground)]">
            Immutable Audit Log
          </h1>
          <p className="mt-0.5 text-sm text-[var(--muted)]">
            Append-only system state snapshots. SQL UPDATE and DELETE operations are blocked by trigger.
          </p>
        </div>
        <button
          type="button"
          disabled={verifying}
          onClick={handleVerify}
          className="inline-flex items-center gap-2 rounded-full bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-foreground)] transition-opacity hover:opacity-90 disabled:opacity-50"
        >
          <ShieldCheck className="h-4 w-4" />
          {verifying ? 'Verifying...' : 'Verify Integrity'}
        </button>
      </div>

      {verifyMsg && (
        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          className={`flex items-center gap-3 rounded-2xl border p-4 text-xs font-semibold ${
            verifyOk
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-red-200 bg-red-50 text-red-900'
          }`}
        >
          <span className="relative flex h-3 w-3 shrink-0" aria-hidden="true">
            {verifyOk && !shouldReduceMotion && (
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-75" />
            )}
            <span
              className={`relative inline-flex h-3 w-3 rounded-full ${
                verifyOk ? 'bg-emerald-600' : 'bg-red-600'
              }`}
            />
          </span>
          <span>{verifyMsg}</span>
        </motion.div>
      )}

      {/* Vertical Timeline */}
      {auditLogs.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--border-color)] bg-[var(--surface)] p-8 text-center text-sm text-[var(--muted)]">
          No audit log entries recorded yet.
        </div>
      ) : (
        <div className="relative space-y-4 pl-6 before:absolute before:top-2 before:bottom-2 before:left-[11px] before:w-px before:bg-[var(--border-color)]">
          {auditLogs.map((log, idx) => {
            const actor = users.find((u) => u.id === log.performed_by_auth_id);
            const isInsert = log.action === 'INSERT';

            return (
              <motion.div
                key={log.id}
                initial={shouldReduceMotion ? false : { opacity: 0, x: -6 }}
                animate={{ opacity: 1, x: 0 }}
                transition={
                  shouldReduceMotion
                    ? { duration: 0 }
                    : { duration: 0.2, delay: Math.min(idx * 0.02, 0.2) }
                }
                className="relative rounded-2xl border border-[var(--border-color)] bg-[var(--surface)] p-4 shadow-xs"
              >
                {/* Timeline Dot */}
                <span
                  aria-hidden="true"
                  className={`absolute top-5 -left-[22px] h-3 w-3 rounded-full border-2 border-[var(--surface)] ${
                    verifyOk ? 'bg-emerald-500' : isInsert ? 'bg-[var(--primary)]' : 'bg-amber-500'
                  }`}
                />

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs text-[var(--muted)]">#{log.id}</span>
                    <span className="font-mono text-xs font-bold text-[var(--foreground)]">
                      {log.table_name}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${
                        isInsert
                          ? 'bg-blue-100 text-blue-900'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {log.action}
                    </span>
                  </div>
                  <span className="font-mono text-[11px] text-[var(--muted)]">
                    {new Date(log.timestamp).toLocaleString()}
                  </span>
                </div>

                <p className="mt-1.5 text-xs text-[var(--muted)]">
                  Actor:{' '}
                  <span className="font-medium text-[var(--foreground)]">
                    {actor ? `${actor.first_name} ${actor.last_name}` : log.performed_by_auth_id ?? 'System'}
                  </span>
                </p>

                <pre className="mt-2.5 overflow-x-auto rounded-lg border border-[var(--border-color)] bg-[var(--surface-muted)] p-2.5 font-mono text-[11px] text-[var(--foreground)]">
                  {JSON.stringify(log.new_state, null, 2)}
                </pre>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
}
