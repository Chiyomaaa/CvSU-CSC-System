'use client';

import React, { useState } from 'react';
import Link from 'next/link';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setLoading(true);
    setMessage(null);

    const res = await fetch('/api/auth/forgot-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: email.trim().toLowerCase() }),
    });

    const body = (await res.json().catch(() => ({}))) as { message?: string; error?: string };
    setMessage(
      body.message ?? body.error ?? 'If this email is provisioned, a reset link has been sent.'
    );
    setLoading(false);
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
      <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-6 shadow-xs space-y-5">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Reset Password</h1>
          <p className="text-xs text-slate-500 mt-1">
            Enter your provisioned CSC email to receive a password reset link.
          </p>
        </div>

        {message && (
          <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            {message}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          <input
            type="email"
            required
            autoComplete="username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            Send Reset Link
          </button>
        </form>

        <div className="text-center">
          <Link href="/admin/login" className="text-xs font-medium text-slate-600 hover:text-slate-900 hover:underline">
            Back to Sign In
          </Link>
        </div>
      </div>
    </div>
  );
}
