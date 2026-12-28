'use client';

import React, { useState } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { motion, useReducedMotion } from 'motion/react';
import Link from 'next/link';
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { getSiteUrl } from '@/lib/site-url';
import { MatrixAscii } from '@/components/matrix-ascii';
import { ThemeToggle } from '@/components/theme-toggle';

const INPUT_CLASS =
  'w-full rounded-lg border border-[var(--border-color)] bg-[var(--surface-muted)] px-3 py-2.5 text-sm text-[var(--foreground)] placeholder:text-[var(--muted)] focus:bg-[var(--surface)] focus:outline-none focus:ring-2 focus:ring-[var(--focus)]';

const ADMIN_INPUT_CLASS =
  'w-full rounded-lg border border-sky-300/50 bg-sky-300/50 px-4 py-2 text-sm text-sky-950 placeholder:text-slate-700/80 focus:border-sky-200 focus:outline-none focus:ring-2 focus:ring-sky-200/70';

export default function LoginClient({
  variant = 'standard',
  adminScriptFontClassName,
}: {
  variant?: 'standard' | 'admin';
  adminScriptFontClassName?: string;
}) {
  const isAdminVariant = variant === 'admin';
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
    <div
      className={`grid min-h-screen grid-cols-1 ${
        isAdminVariant ? 'md:grid-cols-[53fr_47fr]' : 'bg-[var(--background)] md:grid-cols-2'
      }`}
    >
      <div className="relative hidden min-h-screen overflow-hidden bg-black md:block">
        <MatrixAscii
          src="/matrix-source.svg"
          cellSize={9}
          contrast={158}
          brightness={0}
          density={28}
          speed={100}
          pulse={60}
          className={`h-full w-full ${isAdminVariant ? 'hue-rotate-[75deg]' : ''}`}
        />
        <div
          className={`pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent text-white ${
            isAdminVariant ? 'p-4' : 'p-10'
          }`}
        >
          <p
            className={`font-mono text-[11px] uppercase tracking-[0.2em] ${
              isAdminVariant ? 'text-sky-400' : 'text-emerald-400'
            }`}
          >
            Internal Operations Engine
          </p>
          <h2 className={`mt-2 font-bold tracking-tight ${isAdminVariant ? 'text-xl' : 'text-2xl'}`}>
            Computer Science Clique
          </h2>
          <p className={`mt-1 max-w-sm text-neutral-300 ${isAdminVariant ? 'text-[11px]' : 'text-xs'}`}>
            Execution tracking, governance logbooks, asset custody, and financial auditing.
          </p>
        </div>
      </div>

      <div
        className={`relative flex min-h-screen items-center justify-center p-6 sm:p-10 ${
          isAdminVariant ? '' : 'bg-[var(--background)]'
        }`}
        style={
          isAdminVariant
            ? {
                background:
                  'linear-gradient(32deg, rgba(0, 8, 15, 0.72) 0%, transparent 48%), radial-gradient(ellipse at 100% 0%, rgba(112, 190, 220, 0.6), transparent 55%), linear-gradient(145deg, #1ba5dd 0%, #167ba3 56%, #03435e 100%)',
              }
            : undefined
        }
      >
        {!isAdminVariant && (
          <div className="absolute top-4 right-4">
            <ThemeToggle />
          </div>
        )}

        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.26, ease: 'easeOut' }}
          className={`w-full ${
            isAdminVariant
              ? 'max-w-[22rem] space-y-6 md:translate-y-2'
              : 'max-w-md space-y-5 rounded-2xl border border-[var(--border-color)] bg-[var(--surface)] p-6 shadow-sm sm:p-8'
          }`}
        >
          <div>
            {!isAdminVariant && (
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[var(--accent)] font-mono text-xs font-bold text-[var(--accent-foreground)]">
                CSC
              </span>
            )}
            <h1
              className={`text-3xl font-bold tracking-tight ${
                isAdminVariant ? 'text-center text-sky-950' : 'mt-4 text-[var(--foreground)]'
              }`}
            >
              {isAdminVariant ? (
                <>
                  Officer{' '}
                  <span
                    className={adminScriptFontClassName ?? 'font-serif font-normal italic'}
                  >
                    Sign-in
                  </span>
                </>
              ) : (
                'Sign in to CSC'
              )}
            </h1>
            <p
              className={`mt-1 text-xs ${
                isAdminVariant ? 'text-center text-sky-950' : 'text-[var(--muted)]'
              }`}
            >
              {isAdminVariant
                ? 'Sign in to manage organizational tasks, and documents.'
                : 'Invite-only internal operations system. Sign in with your provisioned account.'}
            </p>
          </div>

          {statusMsg && (
            <div
              className={`rounded-lg p-3 text-xs ${
                isAdminVariant
                  ? 'border border-sky-200/70 bg-sky-100/70 text-sky-950'
                  : 'border border-amber-200 bg-amber-50 text-amber-900'
              }`}
            >
              {statusMsg}
            </div>
          )}

          <form onSubmit={handlePasswordLogin} className={isAdminVariant ? 'space-y-4' : 'space-y-3'}>
            <div className={isAdminVariant ? 'space-y-1.5' : ''}>
              {isAdminVariant && (
                <label htmlFor="admin-login-email" className="block text-[11px] text-sky-950">
                  CvSU Email
                </label>
              )}
              <div className="relative">
                <input
                  id={isAdminVariant ? 'admin-login-email' : undefined}
                  type="email"
                  required
                  autoComplete="username"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={isAdminVariant ? 'you@cvsu.edu.ph' : 'you@example.com'}
                  className={`${isAdminVariant ? ADMIN_INPUT_CLASS : INPUT_CLASS} ${
                    isAdminVariant ? 'pl-10' : ''
                  }`}
                />
                {isAdminVariant && (
                  <Mail
                    aria-hidden="true"
                    className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-sky-900/65"
                  />
                )}
              </div>
            </div>
            <div className={isAdminVariant ? 'space-y-1.5 pb-2.5' : ''}>
              {isAdminVariant && (
                <label htmlFor="admin-login-password" className="block text-[11px] text-sky-950">
                  Password
                </label>
              )}
              <div className="relative">
                <input
                  id={isAdminVariant ? 'admin-login-password' : undefined}
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password"
                  className={`${isAdminVariant ? ADMIN_INPUT_CLASS : INPUT_CLASS} ${
                    isAdminVariant ? 'pl-10 pr-24' : 'pr-10'
                  }`}
                />
                {isAdminVariant && (
                  <LockKeyhole
                    aria-hidden="true"
                    className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-sky-900/65"
                  />
                )}
                {isAdminVariant ? (
                  <div className="absolute inset-y-0 right-2 flex items-center gap-1">
                    <Link
                      href="/forgot-password"
                      className="rounded px-1 text-xs font-medium text-sky-800 hover:text-sky-950 hover:underline"
                    >
                      Forgot?
                    </Link>
                    <button
                      type="button"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="rounded p-1 text-sky-900/70 hover:text-sky-950"
                    >
                      {showPassword ? (
                        <EyeOff aria-hidden="true" className="h-4 w-4" />
                      ) : (
                        <Eye aria-hidden="true" className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-[var(--muted)] hover:text-[var(--foreground)]"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                )}
              </div>
            </div>

            {!isAdminVariant && (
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
            )}

            <button
              type="submit"
              disabled={loading}
              className={`w-full px-4 text-sm font-semibold transition-opacity hover:opacity-90 disabled:opacity-50 ${
                isAdminVariant
                  ? 'rounded-md bg-[#00131c] py-2 text-white'
                  : 'rounded-full bg-[var(--accent)] py-2.5 text-[var(--accent-foreground)]'
              }`}
            >
              {isAdminVariant ? (
                <span className="inline-flex items-center justify-center gap-2">
                  Sign In
                  <ArrowRight aria-hidden="true" className="h-4 w-4" />
                </span>
              ) : (
                'Sign In'
              )}
            </button>
          </form>

          {isAdminVariant && (
            <p className="text-center text-[11px] text-sky-1000">
              Locked out? Contact{' '}
              <a
                href="mailto:csc.imu@cvsu.edu.ph"
                className="font-semibold text-sky-1000 hover:underline"
              >
                csc.imu@cvsu.edu.ph
              </a>
            </p>
          )}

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
                className={`w-full rounded-full border px-4 py-2.5 text-sm font-semibold transition-colors disabled:opacity-50 ${
                  isAdminVariant
                    ? 'border-sky-200/60 bg-sky-100/40 text-sky-950 hover:bg-sky-100/60'
                    : 'border-[var(--border-color)] bg-[var(--surface)] text-[var(--foreground)] hover:bg-[var(--surface-muted)]'
                }`}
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
