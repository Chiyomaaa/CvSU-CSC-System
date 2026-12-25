'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useCsc } from '@/components/csc-provider';

export default function ConfirmStudentNumberPage() {
  const router = useRouter();
  const { currentUser, loading, refresh } = useCsc();

  const existing = currentUser.student_number?.trim() ?? '';
  const hasExisting = existing.length > 0;

  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const submitStudentNumber = async (studentNumber: string) => {
    setError(null);
    setSaving(true);
    try {
      const res = await fetch('/api/account/student-number', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ student_number: studentNumber.trim() }),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(body.error ?? 'Could not save student number.');
        setSaving(false);
        return;
      }
      await refresh();
      router.push('/dashboard');
      router.refresh();
    } catch {
      setError('Unable to reach the server. Please try again.');
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--background)] p-6 text-sm text-[var(--muted)]">
        Loading account...
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--background)] p-6">
      <div className="w-full max-w-md space-y-5 rounded-2xl border border-[var(--border-color)] bg-[var(--surface)] p-6 shadow-sm sm:p-8">
        <div>
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[var(--accent)] font-mono text-xs font-bold text-[var(--accent-foreground)]">
            CSC
          </span>
          <h1 className="mt-4 text-xl font-bold tracking-tight text-[var(--foreground)]">
            Confirm your student number
          </h1>
          <p className="mt-1 text-xs text-[var(--muted)]">
            {hasExisting
              ? 'Please verify the student number on file. Once confirmed, only an admin can change it.'
              : 'Enter your official student number to continue. Once confirmed, only an admin can change it.'}
          </p>
        </div>

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
            {error}
          </div>
        )}

        {hasExisting && !editing ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-[var(--border-color)] bg-[var(--surface-muted)] p-4 text-center">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">
                Student Number on File
              </p>
              <p className="mt-1 font-mono text-lg font-bold text-[var(--foreground)]">
                {existing}
              </p>
              <p className="mt-2 text-xs text-[var(--foreground)]">Is this correct?</p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => submitStudentNumber(existing)}
                className="flex-1 rounded-full bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-[var(--accent-foreground)] transition-opacity hover:opacity-90 disabled:opacity-50"
              >
                {saving ? 'Saving...' : 'Yes, confirm'}
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => {
                  setValue(existing);
                  setEditing(true);
                  setError(null);
                }}
                className="flex-1 rounded-full border border-[var(--border-color)] bg-[var(--surface)] px-4 py-2.5 text-sm font-semibold text-[var(--foreground)] transition-colors hover:bg-[var(--surface-muted)] disabled:opacity-50"
              >
                Edit
              </button>
            </div>
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void submitStudentNumber(value);
            }}
            className="space-y-3"
          >
            <input
              type="text"
              required
              autoFocus
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder="e.g. 2024-00001"
              className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--surface-muted)] px-3 py-2.5 font-mono text-sm text-[var(--foreground)] placeholder:text-[var(--muted)] focus:bg-[var(--surface)] focus:outline-none focus:ring-2 focus:ring-[var(--focus)]"
            />
            <div className="flex gap-2">
              {hasExisting && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => {
                    setEditing(false);
                    setError(null);
                  }}
                  className="rounded-full border border-[var(--border-color)] bg-[var(--surface)] px-4 py-2.5 text-sm font-semibold text-[var(--foreground)] hover:bg-[var(--surface-muted)] disabled:opacity-50"
                >
                  Cancel
                </button>
              )}
              <button
                type="submit"
                disabled={saving}
                className="flex-1 rounded-full bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-[var(--accent-foreground)] transition-opacity hover:opacity-90 disabled:opacity-50"
              >
                {saving ? 'Saving...' : 'Save & confirm'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
