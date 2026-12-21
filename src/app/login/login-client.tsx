'use client';

import React, { useState } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { motion, useReducedMotion } from 'motion/react';
import { Eye, EyeOff } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { getSiteUrl } from '@/lib/site-url';
import { MatrixAscii } from '@/components/matrix-ascii';
import { ThemeToggle } from '@/components/theme-toggle';

const INPUT_CLASS =
  'w-full rounded-lg border border-[var(--border-color)] bg-[var(--surface-muted)] px-3 py-2.5 text-sm text-[var(--foreground)] placeholder:text-[var(--muted)] focus:bg-[var(--surface)] focus:outline-none focus:ring-2 focus:ring-[var(--focus)]';

export default function LoginClient() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const shouldReduceMotion = useReducedMotion();
  const errorParam = searchParams.get('error');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(
    errorParam === 'not_provisioned'
      ? 'Not provisioned: your email is not in the CSC invite-only allowlist or your account is inactive.'
      : errorParam === 'temp_password_expired'
        ? 'Temporary password expired. Ask an admin to reset it.'
        : null
  );
  const [loading, setLoading] = useState(false);

  const enableGoogle = process.env.NEXT_PUBLIC_ENABLE_GOOGLE === 'true';

  const handleGoogleLogin = async () => {
    const supabase = createClient();
    if (!supabase) return;
    setLoading(true);
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${getSiteUrl()}/auth/callback`,
        queryParams: { hd: 'cvsu.edu.ph' },
      },
    });
    setLoading(false);
  };

  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) return;
    setLoading(true);
    setStatusMsg(null);

    try {
      const res = await fetch('/api/auth/password-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          password,
          rememberMe,
        }),
      });

      const body = (await res.json().catch(() => ({}))) as {
        error?: string;
        mustChangePassword?: boolean;
      };

      if (!res.ok) {
        setStatusMsg(body.error ?? 'Unable to sign in right now. Please try again.');
        setLoading(false);
        return;
      }

      router.push(body.mustChangePassword ? '/account/change-password' : '/dashboard');
      router.refresh();
    } catch {
      const offline = typeof navigator !== 'undefined' && !navigator.onLine;
      setStatusMsg(
        offline
          ? 'No internet connection. Please check your network and try again.'
          : 'Unable to reach the server. Please try again.'
      );
      setLoading(false);
    }
  };

  return (
    <div className="grid min-h-screen grid-cols-1 bg-[var(--background)] md:grid-cols-2">
      {/* Left Matrix ASCII Hero (desktop only, always black) */}
      <div className="relative hidden min-h-screen overflow-hidden bg-black md:block">
        <MatrixAscii
          src="/matrix-source.svg"
          cellSize={9}
          contrast={158}
          brightness={0}
          density={28}
          speed={100}
          pulse={60}
          className="h-full w-full"
        />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent p-10 text-white">
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-emerald-400">
            Internal Operations Engine
          </p>
          <h2 className="mt-2 text-2xl font-bold tracking-tight">
            Computer Science Clique
          </h2>
          <p className="mt-1 max-w-sm text-xs text-neutral-300">
            Execution tracking, governance logbooks, asset custody, and financial auditing.
          </p>
        </div>
      </div>

      {/* Right Sign-in Form Panel */}
      <div className="relative flex items-center justify-center p-6 sm:p-10">
        <div className="absolute top-4 right-4">
          <ThemeToggle />
        </div>

        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.26, ease: 'easeOut' }}
          className="w-full max-w-md space-y-5 rounded-2xl border border-[var(--border-color)] bg-[var(--surface)] p-6 shadow-sm sm:p-8"
        >
          <div>
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[var(--accent)] font-mono text-xs font-bold text-[var(--accent-foreground)]">
              CSC
            </span>
            <h1 className="mt-4 text-2xl font-bold tracking-tight text-[var(--foreground)]">
              Sign in to CSC
            </h1>
            <p className="mt-1 text-xs text-[var(--muted)]">
              Invite-only internal operations system. Sign in with your provisioned account.
            </p>
          </div>

          {statusMsg && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              {statusMsg}
            </div>
          )}

          <form onSubmit={handlePasswordLogin} className="space-y-3">
            <input
              type="email"
              required
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className={INPUT_CLASS}
            />
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
                className={`${INPUT_CLASS} pr-10`}
              />
              <button
                type="button"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-[var(--muted)] hover:text-[var(--foreground)]"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>

            <div className="flex items-start justify-between gap-2 pt-0.5">
              <label className="flex cursor-pointer items-start gap-2 text-xs text-[var(--foreground)]">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="mt-0.5 rounded border-[var(--border-color)]"
                />
                <span>
                  <span className="font-medium">Remember me</span>
                  <span className="block text-[11px] text-[var(--muted)]">
                    Don&apos;t use on shared computers.
                  </span>
                </span>
              </label>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-full bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-[var(--accent-foreground)] transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              Sign In
            </button>
          </form>

          {enableGoogle && (
            <>
              <div className="relative flex items-center py-1">
                <div className="grow border-t border-[var(--border-color)]" />
                <span className="mx-3 text-[11px] uppercase text-[var(--muted)]">or</span>
                <div className="grow border-t border-[var(--border-color)]" />
              </div>
              <button
                type="button"
                disabled={loading}
                onClick={handleGoogleLogin}
                className="w-full rounded-full border border-[var(--border-color)] bg-[var(--surface)] px-4 py-2.5 text-sm font-semibold text-[var(--foreground)] transition-colors hover:bg-[var(--surface-muted)] disabled:opacity-50"
              >
                Sign in with Google (@cvsu.edu.ph)
              </button>
            </>
          )}
        </motion.div>
      </div>
    </div>
  );
}
