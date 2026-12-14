'use client';

import React, { useEffect, useState } from 'react';
import { Search, ShieldAlert } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useCsc } from '@/components/csc-provider';

interface LoginFailureRow {
  id: string;
  created_at: string;
  ref_code: string;
  ip: string;
  reason: string;
}

export default function LoginFailuresPage() {
  const { currentProfile } = useCsc();
  const canView = currentProfile === 'EXEC_BOARD' || currentProfile === 'STEWARD';

  const [rows, setRows] = useState<LoginFailureRow[]>([]);
  const [refSearch, setRefSearch] = useState('');

  useEffect(() => {
    if (!canView) return;
    const supabase = createClient();
    if (!supabase) return;
    supabase
      .from('login_failures')
      .select('id, created_at, ref_code, ip, reason')
      .order('created_at', { ascending: false })
      .limit(100)
      .then(({ data }) => {
        if (data) setRows(data as LoginFailureRow[]);
      });
  }, [canView]);

  if (!canView) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 p-6 text-sm text-red-800 flex items-start gap-3">
        <ShieldAlert className="h-5 w-5 shrink-0 text-red-600 mt-0.5" />
        <div>
          <p className="font-semibold">Access Denied</p>
          <p className="mt-1">Only EXEC_BOARD and System Stewards can view login failure diagnostics.</p>
        </div>
      </div>
    );
  }

  const filtered = refSearch.trim()
    ? rows.filter((r) => r.ref_code.toLowerCase().includes(refSearch.trim().toLowerCase()))
    : rows;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Login Failure Diagnostics</h1>
        <p className="text-sm text-slate-500">
          30-day rolling log of failed login attempts. Search by the user&apos;s Ref code.
        </p>
      </div>

      <div className="relative max-w-xs">
        <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          value={refSearch}
          onChange={(e) => setRefSearch(e.target.value)}
          placeholder="Search by Ref code (e.g. 7K2F)"
          className="w-full rounded-md border border-slate-300 bg-white pl-8 pr-3 py-1.5 text-sm text-black"
        />
      </div>

      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 bg-slate-50 font-semibold uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Ref Code</th>
              <th className="px-4 py-3">Reason</th>
              <th className="px-4 py-3">IP</th>
              <th className="px-4 py-3">Timestamp</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 font-mono">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-4 py-6 text-center text-slate-500 font-sans">
                  No matching login failures found.
                </td>
              </tr>
            ) : (
              filtered.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-bold text-slate-900">{r.ref_code}</td>
                  <td className="px-4 py-3">
                    <span className="rounded bg-amber-100 px-2 py-0.5 font-semibold text-amber-900">
                      {r.reason}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{r.ip}</td>
                  <td className="px-4 py-3 text-slate-600">{new Date(r.created_at).toLocaleString()}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
