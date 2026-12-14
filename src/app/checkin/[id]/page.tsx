'use client';

import React, { useState } from 'react';
import { useParams, useSearchParams } from 'next/navigation';

export default function EventCheckinPage() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const token = searchParams.get('token') ?? '';

  const [studentNumber, setStudentNumber] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [ok, setOk] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentNumber.trim()) return;
    setLoading(true);
    setMsg(null);

    const res = await fetch(`/api/events/${params.id}/checkin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ student_number: studentNumber.trim(), token }),
    });

    const body = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
    if (!res.ok) {
      setOk(false);
      setMsg(body.error ?? 'Check-in failed.');
    } else {
      setOk(true);
      setMsg('Checked in as PRESENT.');
      setStudentNumber('');
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
      <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-6 space-y-4">
        <h1 className="text-xl font-bold text-slate-900">Event Check-In</h1>
        <p className="text-xs text-slate-500">Enter your student number to record your attendance.</p>

        {msg && (
          <div
            className={`rounded-md border p-3 text-xs ${
              ok
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-red-200 bg-red-50 text-red-800'
            }`}
          >
            {msg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          <input
            type="text"
            required
            value={studentNumber}
            onChange={(e) => setStudentNumber(e.target.value)}
            placeholder="Student number (e.g. 2024-00123)"
            className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-black"
          />
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {loading ? 'Checking in...' : 'Check In'}
          </button>
        </form>
      </div>
    </div>
  );
}
