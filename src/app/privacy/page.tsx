'use client';

import React, { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { useCsc } from '@/components/csc-provider';

import { NOTICE_VERSION } from '@/lib/privacy';

export default function PrivacyPage() {
  const { currentUser, refresh } = useCsc();
  const [error, setError] = useState<string | null>(null);
  const [acknowledgedAt, setAcknowledgedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    if (!supabase || !currentUser.id) return;
    supabase
      .from('privacy_acknowledgements')
      .select('acknowledged_at')
      .eq('user_id', currentUser.id)
      .eq('notice_version', NOTICE_VERSION)
      .maybeSingle()
      .then(({ data }) => {
        if (data?.acknowledged_at) setAcknowledgedAt(data.acknowledged_at);
      });
  }, [currentUser.id]);

  const handleAcknowledge = async () => {
    const supabase = createClient();
    if (!supabase || !currentUser.id) return;
    setLoading(true);
    setError(null);
    const { data, error: insertError } = await supabase
      .from('privacy_acknowledgements')
      .insert({ user_id: currentUser.id, notice_version: NOTICE_VERSION })
      .select('acknowledged_at')
      .single();
    if (insertError || !data?.acknowledged_at) {
      console.error('privacy acknowledgement failed:', insertError?.message);
      setError('Could not record your acknowledgement. Please try again.');
      setLoading(false);
      return;
    }
    setAcknowledgedAt(data.acknowledged_at);
    await refresh();
    setLoading(false);
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Data Privacy Notice ({NOTICE_VERSION})</h1>
        <p className="text-sm text-slate-500">Placeholder notice — pending confirmation by the school Data Privacy Officer.</p>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white p-5 space-y-3 text-sm text-slate-700">
        <p>
          The Computer Science Clique (CSC) Organization System collects only operational records required for student organization governance (student numbers, names, official/personal emails, attendance, and financial receipts).
        </p>
        <p>
          All records are scoped to academic terms, protected by Row-Level Security, and never sold or shared with third parties.
        </p>
        {acknowledgedAt ? (
          <p className="rounded bg-emerald-50 border border-emerald-200 p-3 text-xs font-semibold text-emerald-800">
            Acknowledged on {new Date(acknowledgedAt).toLocaleString()} ({NOTICE_VERSION}).
          </p>
        ) : (
          <button
            type="button"
            disabled={loading || !currentUser.id}
            onClick={handleAcknowledge}
            className="rounded-md bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            I Acknowledge This Privacy Notice
          </button>
        )}
        {error && (
          <p role="alert" className="mt-2 text-sm font-medium text-red-700">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
