'use client';

import React, { useState } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';

export default function LoginClient({
  devPasswordEnabled,
}: {
  devPasswordEnabled: boolean; // TEMPORARY DEV LOGIN - REMOVE
}) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const errorParam = searchParams.get('error');

  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  // TEMPORARY DEV LOGIN - REMOVE
  const [devPassword, setDevPassword] = useState('');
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
        redirectTo: `${window.location.origin}/auth/callback`,
        queryParams: { hd: 'cvsu.edu.ph' },
      },
    });
    setLoading(false);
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

    // Always show a generic message so the login page cannot be used to enumerate allowlisted emails.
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
      setStatusMsg(error?.message ?? 'Invalid code.');
      setLoading(false);
      return;
    }

    const { data: appUser } = await supabase
      .from('users')
      .select('id, is_active')
      .eq('supabase_auth_id', data.user.id)
      .maybeSingle();

    if (!appUser || !appUser.is_active) {
      await supabase.auth.signOut();
      setStatusMsg('Not provisioned: your email is not in the CSC invite-only allowlist.');
      setLoading(false);
      return;
    }

    router.push('/dashboard');
    router.refresh();
  };

  // TEMPORARY DEV LOGIN - REMOVE
  const handleDevPasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !devPassword) return;
    setLoading(true);
    setStatusMsg(null);

    const res = await fetch('/api/auth/dev-login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: email.trim().toLowerCase(), password: devPassword }),
    });

    if (!res.ok) {
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      setStatusMsg(body.error ?? 'Invalid credentials or not provisioned.');
      setLoading(false);
      return;
    }

    router.push('/dashboard');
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
            Invite-only internal operations system. Sign in with a 6-digit code sent to your provisioned school or personal email.
          </p>
        </div>

        {statusMsg && (
          <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            {statusMsg}
          </div>
        )}

        {enableGoogle && (
          <>
            <button
              type="button"
              disabled={loading}
              onClick={handleGoogleLogin}
              className="w-full rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              Sign in with Google (@cvsu.edu.ph)
            </button>

            <div className="relative flex items-center py-1">
              <div className="grow border-t border-slate-200" />
              <span className="mx-3 text-[11px] uppercase text-slate-400">or Email OTP</span>
              <div className="grow border-t border-slate-200" />
            </div>
          </>
        )}

        {!otpSent ? (
          <form onSubmit={handleSendOtp} className="space-y-3">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50"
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
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono tracking-widest"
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

        {/* TEMPORARY DEV LOGIN - REMOVE */}
        {devPasswordEnabled && (
          <form onSubmit={handleDevPasswordLogin} className="pt-4 border-t border-dashed border-amber-300 space-y-2.5">
            <p className="text-[11px] font-mono font-semibold text-amber-800">
              TEMPORARY DEV PASSWORD LOGIN (LOCAL ONLY)
            </p>
            <input
              type="password"
              required
              value={devPassword}
              onChange={(e) => setDevPassword(e.target.value)}
              placeholder="Dev password"
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-md bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
            >
              Dev Sign In
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
