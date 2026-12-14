'use client';

import React, { useEffect, useState } from 'react';
import { ShieldAlert } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useCsc } from '@/components/csc-provider';

interface GrievanceRow {
  id: string;
  subject: string;
  details: string;
  status: 'OPEN' | 'UNDER_REVIEW' | 'RESOLVED' | 'DISMISSED';
  resolution_notes: string | null;
  created_at: string;
}

export default function GrievancesPage() {
  const { activeTerm, currentUser, isReadOnly } = useCsc();
  const [rows, setRows] = useState<GrievanceRow[]>([]);
  const [subject, setSubject] = useState('');
  const [details, setDetails] = useState('');

  useEffect(() => {
    const supabase = createClient();
    if (!supabase || !activeTerm.id) return;
    supabase
      .from('grievances')
      .select('id, subject, details, status, resolution_notes, created_at')
      .eq('academic_term_id', activeTerm.id)
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        if (data) setRows(data as GrievanceRow[]);
      });
  }, [activeTerm.id]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = createClient();
    if (!supabase || isReadOnly || !subject.trim() || !details.trim()) return;
    await supabase.from('grievances').insert({
      academic_term_id: activeTerm.id,
      submitted_by_user_id: currentUser.id,
      subject: subject.trim(),
      details: details.trim(),
    });
    setSubject('');
    setDetails('');
    const { data } = await supabase
      .from('grievances')
      .select('id, subject, details, status, resolution_notes, created_at')
      .eq('academic_term_id', activeTerm.id)
      .order('created_at', { ascending: false });
    if (data) setRows(data as GrievanceRow[]);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Confidential Grievances</h1>
        <p className="text-sm text-slate-500">
          Visible only to the submitter, Internal Affairs Officers, and EXEC_BOARD.
        </p>
      </div>

      {!isReadOnly && (
        <form onSubmit={handleSubmit} className="rounded-lg border border-slate-200 bg-white p-4 space-y-3">
          <input
            type="text"
            required
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Subject..."
            className="w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-black"
          />
          <textarea
            required
            rows={3}
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            placeholder="Confidential details..."
            className="w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-black"
          />
          <button
            type="submit"
            className="rounded-md bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
          >
            Submit Confidential Grievance
          </button>
        </form>
      )}

      <div className="space-y-3">
        {rows.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500 flex flex-col items-center gap-2">
            <ShieldAlert className="h-5 w-5 text-slate-400" />
            <span>No grievances visible to your account.</span>
          </div>
        ) : (
          rows.map((g) => (
            <div key={g.id} className="rounded-lg border border-slate-200 bg-white p-4 space-y-2">
              <div className="flex items-center justify-between">
                <h2 className="font-semibold text-slate-900">{g.subject}</h2>
                <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
                  {g.status}
                </span>
              </div>
              <p className="text-sm text-slate-700">{g.details}</p>
              {g.resolution_notes && (
                <p className="rounded bg-slate-50 p-2 text-xs text-slate-600">
                  Resolution: {g.resolution_notes}
                </p>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
