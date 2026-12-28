'use client';

import React, { useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';

const TOKEN_WINDOW_SECONDS = 60;

export default function EventCheckinPage() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const shouldReduceMotion = useReducedMotion();
  const urlToken = searchParams.get('token') ?? '';
  const [fetchedToken, setFetchedToken] = useState('');
  const token = urlToken || fetchedToken;

  const [studentNumber, setStudentNumber] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [ok, setOk] = useState(false);
  const [loading, setLoading] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(TOKEN_WINDOW_SECONDS);

  useEffect(() => {
    if (ok || urlToken) return;
    let active = true;

    const fetchToken = async () => {
      try {
        const res = await fetch(`/api/events/${params.id}/qr-token`);
        if (!res.ok) return;
        const data = (await res.json()) as { token?: string; expiresInSeconds?: number };
        if (active && data.token) {
          setFetchedToken(data.token);
          if (typeof data.expiresInSeconds === 'number') {
            setSecondsLeft(data.expiresInSeconds);
          }
        }
      } catch {
        // Leave token empty; server will reject on submit.
      }
    };

    void fetchToken();
    const refreshId = setInterval(() => {
      void fetchToken();
    }, 30_000);

    return () => {
      active = false;
      clearInterval(refreshId);
    };
  }, [ok, params.id, urlToken]);

  useEffect(() => {
    if (ok) return;
    let lastSlot = Math.floor(Date.now() / 60000);

    const tick = () => {
      const now = Date.now();
      const slot = Math.floor(now / 60000);
      setSecondsLeft(60 - (Math.floor(now / 1000) % 60));

      if (slot !== lastSlot && !urlToken) {
        lastSlot = slot;
        void fetch(`/api/events/${params.id}/qr-token`)
          .then((res) => (res.ok ? res.json() : null))
          .then((data: { token?: string } | null) => {
            if (data?.token) setFetchedToken(data.token);
          })
          .catch(() => {});
      }
    };

    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [ok, params.id, urlToken]);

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

  const size = 64;
  const strokeWidth = 5;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - secondsLeft / TOKEN_WINDOW_SECONDS);

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-[var(--background)] p-4">

      <motion.div
        initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.24, ease: 'easeOut' }}
        className="w-full max-w-md space-y-5 rounded-2xl border border-[var(--border-color)] bg-[var(--surface)] p-6 shadow-sm sm:p-8"
      >
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-[var(--foreground)]">
              Event Check-In
            </h1>
            <p className="mt-1 text-xs text-[var(--muted)]">
              Enter your student number to record your attendance.
            </p>
          </div>

          {/* Countdown Ring or Animated Success Checkmark */}
          <AnimatePresence mode="wait">
            {ok ? (
              <motion.div
                key="checked-in"
                initial={shouldReduceMotion ? false : { scale: 0.6, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={shouldReduceMotion ? { duration: 0 } : { type: 'spring', stiffness: 360, damping: 22 }}
                className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700"
                aria-label="Check-in successful"
              >
                <svg viewBox="0 0 24 24" className="h-8 w-8" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <motion.path
                    d="M5 13l4 4L19 7"
                    initial={shouldReduceMotion ? false : { pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.45, ease: 'easeOut' }}
                  />
                </svg>
              </motion.div>
            ) : (
              <motion.div
                key="countdown"
                exit={{ opacity: 0, scale: 0.85 }}
                className="relative inline-flex h-16 w-16 shrink-0 items-center justify-center"
                aria-label={`QR window refreshes in ${secondsLeft} seconds`}
              >
                <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
                  <circle
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    fill="none"
                    strokeWidth={strokeWidth}
                    className="stroke-[var(--surface-muted)]"
                  />
                  <circle
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    fill="none"
                    strokeWidth={strokeWidth}
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={offset}
                    className={`transition-[stroke-dashoffset] duration-1000 ease-linear ${
                      secondsLeft <= 10 ? 'stroke-amber-500' : 'stroke-[var(--primary)]'
                    }`}
                  />
                </svg>
                <span className="absolute font-mono text-xs font-bold text-[var(--foreground)]">
                  {secondsLeft}s
                </span>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <AnimatePresence>
          {msg && (
            <motion.div
              initial={shouldReduceMotion ? false : { opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              className={`rounded-xl border p-3 text-xs font-medium ${
                ok
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-red-200 bg-red-50 text-red-800'
              }`}
            >
              {msg}
            </motion.div>
          )}
        </AnimatePresence>

        <form onSubmit={handleSubmit} className="space-y-3">
          <input
            type="text"
            required
            value={studentNumber}
            onChange={(e) => setStudentNumber(e.target.value)}
            placeholder="Student number (e.g. 2024-00123)"
            className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--surface-muted)] px-3 py-2.5 text-sm text-[var(--foreground)] placeholder:text-[var(--muted)] focus:bg-[var(--surface)] focus:outline-none focus:ring-2 focus:ring-[var(--focus)]"
          />
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-full bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-[var(--accent-foreground)] transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {loading ? 'Checking in...' : 'Check In'}
          </button>
        </form>
      </motion.div>
    </div>
  );
}
