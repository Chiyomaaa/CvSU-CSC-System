'use client';

import React, { useState } from 'react';
import { Lock, ShieldAlert } from 'lucide-react';
import { AccessRestricted } from '@/components/access-restricted';
import { useCsc } from '@/components/csc-provider';

export default function TermAdminPage() {
  const { activeTerm, currentProfile, loading, isReadOnly, freezeActiveTerm } = useCsc();
  const [blockers, setBlockers] = useState<string[]>([]);
  const [frozenSuccess, setFrozenSuccess] = useState(false);

  const isSteward = currentProfile === 'STEWARD';
  const canView = currentProfile === 'EXEC_BOARD' || isSteward;

  if (!loading && !canView) {
    return <AccessRestricted />;
  }

  const handleFreeze = async () => {
    const res = await freezeActiveTerm();
    if (!res.ok) {
      setBlockers(res.blockers);
      setFrozenSuccess(false);
    } else {
      setBlockers([]);
      setFrozenSuccess(true);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Term Administration & Freeze Engine</h1>
        <p className="text-sm text-slate-500">
          Year-end handover protocol. Only the System Steward can freeze an active academic term.
        </p>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-semibold text-slate-900">{activeTerm.name} ({activeTerm.short_code})</h2>
            <p className="text-xs text-slate-500">
              {activeTerm.start_date} to {activeTerm.end_date}
            </p>
          </div>
          <span
            className={`rounded px-2.5 py-1 font-mono text-xs font-semibold ${
              activeTerm.is_frozen
                ? 'bg-amber-100 text-amber-800'
                : 'bg-emerald-100 text-emerald-800'
            }`}
          >
            {activeTerm.is_frozen ? 'FROZEN (READ-ONLY)' : 'ACTIVE'}
          </span>
        </div>

        <div className="rounded-md bg-slate-50 p-4 text-xs text-slate-600 space-y-1.5 border border-slate-100">
          <p className="font-semibold text-slate-800">Pre-Freeze Handover Criteria:</p>
          <p>1. All tasks within the active term must resolve to VERIFIED or CANCELLED.</p>
          <p>2. Property registries must reconcile all items (no active CHECKED_OUT assets).</p>
          <p>3. Finance Ledger must settle all pending/approved disbursements.</p>
          <p>4. All meeting minutes must transition to LOCKED.</p>
        </div>

        {blockers.length > 0 && (
          <div className="rounded-md border border-red-200 bg-red-50 p-4 text-xs text-red-800 space-y-1">
            <p className="font-semibold flex items-center gap-1.5">
              <ShieldAlert className="h-4 w-4 text-red-600" /> Freeze Blocked — Unresolved Items:
            </p>
            <ul className="list-disc pl-5 space-y-0.5">
              {blockers.map((b) => (
                <li key={b}>{b}</li>
              ))}
            </ul>
          </div>
        )}

        {frozenSuccess && (
          <div className="rounded-md border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-800">
            Term {activeTerm.name} has been transitioned to FROZEN. All records are now permanently read-only.
          </div>
        )}

        {!isReadOnly && (
          <button
            type="button"
            disabled={!isSteward}
            onClick={handleFreeze}
            className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            <Lock className="h-3.5 w-3.5" />
            {isSteward ? 'Execute Term Freeze' : 'System Steward Role Required'}
          </button>
        )}
      </div>
    </div>
  );
}
