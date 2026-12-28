'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff, LogOut } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useCsc } from '@/components/csc-provider';
import type { UserBirthday } from '@/lib/types';

export default function AccountPage() {
  const router = useRouter();
  const { currentUser, currentAssignment, currentProfile, userBirthdays, saveMyBirthday, deleteMyBirthday } = useCsc();
  const existingBirthday = userBirthdays.find((b) => b.user_id === currentUser.id);
  const [bdayMsg, setBdayMsg] = useState<string | null>(null);
  const [emails, setEmails] = useState<{ email: string; kind: string }[]>([]);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    if (!supabase || !currentUser.id) return;
    supabase
      .from('user_emails')
      .select('email, kind')
      .eq('user_id', currentUser.id)
      .then(({ data }) => {
        if (data) setEmails(data as { email: string; kind: string }[]);
      });
  }, [currentUser.id]);

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    if (password.length < 12) {
      setMsg('Password must be at least 12 characters.');
      return;
    }
    if (password !== confirm) {
      setMsg('Passwords do not match.');
      return;
    }
    const supabase = createClient();
    if (!supabase) return;
    setLoading(true);
    const { error } = await supabase.auth.updateUser({ password });
    if (error) {
      setMsg(error.message);
      setLoading(false);
      return;
    }
    await supabase
      .from('users')
      .update({ must_change_password: false })
      .eq('id', currentUser.id);
    await supabase.auth.signOut({ scope: 'others' });
    setPassword('');
    setConfirm('');
    setMsg('Password updated and other sessions signed out.');
    setLoading(false);
  };

  const handleLogout = async () => {
    const supabase = createClient();
    if (supabase) await supabase.auth.signOut();
    router.push('/admin/login');
    router.refresh();
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">My Account</h1>
          <p className="text-sm text-slate-500">Profile, linked emails, and password settings.</p>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <LogOut className="h-3.5 w-3.5" /> Sign Out
        </button>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white p-5 space-y-2 text-sm">
        <p><span className="font-semibold">Name:</span> {currentUser.first_name} {currentUser.last_name}</p>
        <p><span className="font-semibold">Student No.:</span> <span className="font-mono">{currentUser.student_number ?? 'Not set'}</span></p>
        <p>
          <span className="font-semibold">Active Role:</span>{' '}
          <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs">
            {(currentAssignment as { position?: string } | undefined)?.position ??
              (currentProfile === 'NO_ACCESS' ? 'No access' : currentProfile)}
          </span>
        </p>
        <div>
          <p className="font-semibold mb-1">Linked Emails (Read-Only):</p>
          <ul className="list-disc pl-5 text-xs text-slate-600 space-y-0.5">
            {emails.map((e) => (
              <li key={e.email}>
                {e.email} ({e.kind})
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
          <p className="font-semibold">Check your details</p>
          <p className="mt-0.5">
            Make sure your student number and <span className="font-mono">@cvsu.edu.ph</span> email above match your official records. If either is missing, a placeholder, or misspelled, contact an admin to update it (Google sign-in requires an exact email match).
          </p>
        </div>
      </div>

      <form onSubmit={handlePasswordChange} className="rounded-lg border border-slate-200 bg-white p-5 space-y-3">
        <h2 className="font-semibold text-slate-900">Change Password</h2>
        {msg && (
          <div className="rounded border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900">
            {msg}
          </div>
        )}
        <div className="relative">
          <input
            type={showPassword ? 'text' : 'password'}
            required
            minLength={12}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="New password (min 12 chars)"
            className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-black pr-10"
          />
          <button
            type="button"
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            onClick={() => setShowPassword((p) => !p)}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500"
          >
            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
        <input
          type={showPassword ? 'text' : 'password'}
          required
          minLength={12}
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          placeholder="Confirm new password"
          className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-black"
        />
        <button
          type="submit"
          disabled={loading}
          className="rounded-md bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
        >
          Update Password
        </button>
      </form>

      <BirthdaySettings
        key={`${currentUser.id}:${existingBirthday?.birth_month ?? ''}:${existingBirthday?.birth_day ?? ''}:${existingBirthday?.is_hidden ?? ''}`}
        existingBirthday={existingBirthday}
        saveMyBirthday={saveMyBirthday}
        deleteMyBirthday={deleteMyBirthday}
        bdayMsg={bdayMsg}
        setBdayMsg={setBdayMsg}
      />
    </div>
  );
}

function BirthdaySettings({
  existingBirthday,
  saveMyBirthday,
  deleteMyBirthday,
  bdayMsg,
  setBdayMsg,
}: {
  existingBirthday: UserBirthday | undefined;
  saveMyBirthday: (input: {
    birth_month: number;
    birth_day: number;
    is_hidden: boolean;
  }) => Promise<{ ok: boolean; error?: string }>;
  deleteMyBirthday: () => Promise<{ ok: boolean; error?: string }>;
  bdayMsg: string | null;
  setBdayMsg: (message: string | null) => void;
}) {
  const [birthMonth, setBirthMonth] = useState(existingBirthday ? String(existingBirthday.birth_month) : '');
  const [birthDay, setBirthDay] = useState(existingBirthday ? String(existingBirthday.birth_day) : '');
  const [hideBirthday, setHideBirthday] = useState(existingBirthday?.is_hidden ?? false);

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-5 space-y-3">
      <h2 className="font-semibold text-slate-900">Birthday (Optional, Month & Day Only)</h2>
      <p className="text-xs text-slate-500">Shown on the Term Timeline unless hidden. No birth year is stored.</p>
      {bdayMsg && (
        <div className="rounded border border-slate-200 bg-slate-50 p-2 text-xs text-slate-700">{bdayMsg}</div>
      )}
      <div className="flex flex-wrap gap-2">
        <input
          type="number"
          min={1}
          max={12}
          value={birthMonth}
          onChange={(e) => setBirthMonth(e.target.value)}
          placeholder="Month (1-12)"
          className="w-32 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-black"
        />
        <input
          type="number"
          min={1}
          max={31}
          value={birthDay}
          onChange={(e) => setBirthDay(e.target.value)}
          placeholder="Day (1-31)"
          className="w-32 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-black"
        />
      </div>
      <label className="flex items-center gap-2 text-xs text-slate-700">
        <input
          type="checkbox"
          checked={hideBirthday}
          onChange={(e) => setHideBirthday(e.target.checked)}
        />
        Hide my birthday from other officers
      </label>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={async () => {
            const m = Number(birthMonth);
            const d = Number(birthDay);
            if (!m || !d || m < 1 || m > 12 || d < 1 || d > 31) {
              setBdayMsg('Enter a valid month (1-12) and day (1-31).');
              return;
            }
            const res = await saveMyBirthday({ birth_month: m, birth_day: d, is_hidden: hideBirthday });
            setBdayMsg(res.ok ? 'Birthday saved.' : res.error ?? 'Could not save birthday.');
          }}
          className="rounded-md bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
        >
          Save Birthday
        </button>
        {existingBirthday && (
          <button
            type="button"
            onClick={async () => {
              const res = await deleteMyBirthday();
              if (res.ok) {
                setBirthMonth('');
                setBirthDay('');
                setHideBirthday(false);
                setBdayMsg('Birthday removed.');
              } else {
                setBdayMsg(res.error ?? 'Could not remove birthday.');
              }
            }}
            className="rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Remove
          </button>
        )}
      </div>
    </div>
  );
}
