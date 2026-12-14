'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import { Eye, EyeOff } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { getSiteUrl } from '@/lib/site-url';

const INPUT_CLASS =
  'w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-black placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900';

export default function LoginClient() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const errorParam = searchParams.get('error');

  const [method, setMethod] = useState<'password' | 'otp'>('password');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(
    errorParam === 'not_provisioned'
      ? 'Not provisioned: your email is not in the CSC invite-only allowlist or your account is inactive.'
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

      router.push(body.mustChangePassword ? '/reset-password' : '/dashboard');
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

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = createClient();
    if (!supabase || !email.trim()) return;
    setLoading(true);
    setStatusMsg(null);

    await supabase.auth.signInWithOtp({
      email: email.trim().toLowerCase(),
      options: { shouldCreateUser: false },
    });

    setOtpSent(true);
    setStatusMsg('If that email is provisioned in CSC, a 6-digit verification code has been sent.');
    setLoading(false);
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = createClient();
    if (!supabase || !otp.trim()) return;
    setLoading(true);
    setStatusMsg(null);

    const { data, error } = await supabase.auth.verifyOtp({
      email: email.trim().toLowerCase(),
      token: otp.trim(),
      type: 'email',
    });

    if (error || !data.user) {
      setStatusMsg('Invalid or expired verification code.');
      setLoading(false);
      return;
    }

    await supabase.rpc('link_verified_auth_user');

    const { data: appUser } = await supabase
      .from('users')
      .select('id, is_active, must_change_password')
      .eq('supabase_auth_id', data.user.id)
      .maybeSingle();

    if (!appUser || !appUser.is_active) {
      await supabase.auth.signOut();
      setStatusMsg('Not provisioned: your email is not in the CSC invite-only allowlist.');
      setLoading(false);
      return;
    }

    router.push(appUser.must_change_password ? '/reset-password' : '/dashboard');
    router.refresh();
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
      <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-6 shadow-xs space-y-5">
        <div>
          <span className="inline-flex h-8 w-8 items-center justify-center rounded bg-slate-900 text-xs font-mono font-bold text-white">
            CSC
          </span>
          <h1 className="mt-3 text-xl font-bold text-slate-900">
            Computer Science Clique
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Invite-only internal operations system. Sign in with your provisioned account.
          </p>
        </div>

        {statusMsg && (
          <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            {statusMsg}
          </div>
        )}

        {/* Method Tabs */}
        <div className="grid grid-cols-2 rounded-md bg-slate-100 p-1 text-xs font-semibold">
          <button
            type="button"
            onClick={() => {
              setMethod('password');
              setStatusMsg(null);
            }}
            className={`rounded py-1.5 transition-colors ${
              method === 'password' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500'
            }`}
          >
            Password
          </button>
          <button
            type="button"
            onClick={() => {
              setMethod('otp');
              setStatusMsg(null);
            }}
            className={`rounded py-1.5 transition-colors ${
              method === 'otp' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500'
            }`}
          >
            Email code
          </button>
        </div>

        {method === 'password' ? (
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
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900 rounded p-0.5"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>

            <div className="flex items-start justify-between gap-2 pt-0.5">
              <label className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 text-slate-900 focus:ring-slate-900"
                />
                <span>
                  <span className="font-medium">Remember me</span>
                  <span className="block text-[11px] text-slate-500">
                    Don&apos;t use on shared computers.
                  </span>
                </span>
              </label>

              <Link
                href="/forgot-password"
                className="text-xs font-medium text-slate-600 hover:text-slate-900 hover:underline shrink-0"
              >
                Forgot password?
              </Link>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              Sign In
            </button>
          </form>
        ) : !otpSent ? (
          <form onSubmit={handleSendOtp} className="space-y-3">
            <input
              type="email"
              required
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className={INPUT_CLASS}
            />
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              Send 6-Digit Code
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerifyOtp} className="space-y-3">
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              required
              value={otp}
              onChange={(e) => setOtp(e.target.value)}
              placeholder="6-digit code"
              className={`${INPUT_CLASS} font-mono tracking-widest`}
            />
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-md bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              Verify Code
            </button>
          </form>
        )}

        {enableGoogle && (
          <>
            <div className="relative flex items-center py-1">
              <div className="grow border-t border-slate-200" />
              <span className="mx-3 text-[11px] uppercase text-slate-400">or</span>
              <div className="grow border-t border-slate-200" />
            </div>
            <button
              type="button"
              disabled={loading}
              onClick={handleGoogleLogin}
              className="w-full rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50"
            >
              Sign in with Google (@cvsu.edu.ph)
            </button>
          </>
        )}
      </div>
    </div>
  );
}
