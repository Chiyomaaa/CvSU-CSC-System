'use client';

import React, { useState } from 'react';
import { KeyRound, ShieldAlert, UserPlus } from 'lucide-react';
import { useCsc } from '@/components/csc-provider';
import { PermissionProfile, PositionType } from '@/lib/types';
import { addOfficerAction, resetTempPasswordAction } from './actions';

const POSITIONS: PositionType[] = [
  'PRESIDENT',
  'VP_INTERNAL',
  'VP_EXTERNAL',
  'SECRETARY',
  'TREASURER',
  'AUDITOR',
  'EVENT_COORDINATOR',
  'EVENT_DESIGNER',
  'PHOTOGRAPHER',
  'VIDEOGRAPHER',
  'SOCIAL_MEDIA_MANAGER',
  'SCA_MANAGER',
  'LAYOUT_ARTIST',
  'CAPTION_WRITER',
  'SECRETARIAT_OFFICER',
  'FINANCE_STAFF',
  'SPONSORSHIP_OFFICER',
  'MEMBERSHIP_OFFICER',
  'PROPERTY_MANAGER',
  'INTERNAL_AFFAIRS_OFFICER',
  'EXTERNAL_AFFAIRS_OFFICER',
  'FACULTY_ADVISER',
];

const PROFILES: PermissionProfile[] = [
  'EXEC_BOARD',
  'COMMITTEE_LEAD',
  'CREATIVE_STAFF',
  'SECRETARIAT',
  'FINANCE_STAFF',
  'AFFAIRS_STAFF',
];

export default function AddOfficerPage() {
  const { committees, users, currentUser, currentProfile, refresh } = useCsc();
  const canManage = currentProfile === 'EXEC_BOARD' || currentProfile === 'STEWARD';

  const [studentNumber, setStudentNumber] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [emailKind, setEmailKind] = useState<'school' | 'personal'>('school');
  const [position, setPosition] = useState<PositionType>('EVENT_COORDINATOR');
  const [profile, setProfile] = useState<PermissionProfile>('COMMITTEE_LEAD');
  const [committeeId, setCommitteeId] = useState<string>('');
  const [isSteward, setIsSteward] = useState(false);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [createdResult, setCreatedResult] = useState<{ email: string; tempPassword: string } | null>(null);

  if (!canManage) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 p-6 text-sm text-red-800 flex items-start gap-3">
        <ShieldAlert className="h-5 w-5 shrink-0 text-red-600 mt-0.5" />
        <div>
          <p className="font-semibold">Access Denied</p>
          <p className="mt-1">Only EXEC_BOARD and System Stewards can provision new officers.</p>
        </div>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);
    setCreatedResult(null);

    const res = await addOfficerAction({
      student_number: studentNumber,
      first_name: firstName,
      last_name: lastName,
      email,
      email_kind: emailKind,
      position,
      profile,
      committee_id: committeeId || null,
      is_steward: isSteward,
    });

    if (!res.ok) {
      setErrorMsg(res.error ?? 'Failed to add officer.');
    } else if (res.tempPassword && res.email) {
      setCreatedResult({ email: res.email, tempPassword: res.tempPassword });
      setStudentNumber('');
      setFirstName('');
      setLastName('');
      setEmail('');
      await refresh();
    }
    setLoading(false);
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Add Officer</h1>
        <p className="text-sm text-slate-500">
          Provision a new CSC officer: creates their auth account, user profile, email allowlist entry, and active-term role.
        </p>
      </div>

      {errorMsg && (
        <div className="rounded-md border border-red-200 bg-red-50 p-3 text-xs text-red-800">
          {errorMsg}
        </div>
      )}

      {createdResult && (
        <div className="rounded-md border border-emerald-300 bg-emerald-50 p-4 text-sm text-emerald-900 space-y-1.5">
          <p className="font-semibold">Officer Provisioned: {createdResult.email}</p>
          <p className="text-xs">
            Temporary password (shown once — copy it now; they will be required to change it on first login):
          </p>
          <p className="font-mono text-sm font-bold bg-white border border-emerald-200 rounded px-3 py-1.5 select-all">
            {createdResult.tempPassword}
          </p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Student Number</label>
            <input
              type="text"
              required
              value={studentNumber}
              onChange={(e) => setStudentNumber(e.target.value)}
              placeholder="2024-00123"
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-black"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="officer@cvsu.edu.ph"
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-black"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">First Name</label>
            <input
              type="text"
              required
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-black"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Last Name</label>
            <input
              type="text"
              required
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-black"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Email Kind</label>
            <select
              value={emailKind}
              onChange={(e) => setEmailKind(e.target.value as 'school' | 'personal')}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-black"
            >
              <option value="school">school</option>
              <option value="personal">personal</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Committee (Optional)</label>
            <select
              value={committeeId}
              onChange={(e) => setCommitteeId(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-black"
            >
              <option value="">None / Governance</option>
              {committees.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Position</label>
            <select
              value={position}
              onChange={(e) => setPosition(e.target.value as PositionType)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-black"
            >
              {POSITIONS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Permission Profile</label>
            <select
              value={profile}
              onChange={(e) => setProfile(e.target.value as PermissionProfile)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-black"
            >
              {PROFILES.map((pr) => (
                <option key={pr} value={pr}>
                  {pr}
                </option>
              ))}
            </select>
          </div>
        </div>

        <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
          <input
            type="checkbox"
            checked={isSteward}
            disabled={!currentUser.is_steward}
            onChange={(e) => setIsSteward(e.target.checked)}
            className="rounded border-slate-300 disabled:opacity-50"
          />
          System Steward (`is_steward = true` — Steward only)
        </label>

        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
        >
          <UserPlus className="h-4 w-4" />
          {loading ? 'Provisioning...' : 'Create Officer Account'}
        </button>
      </form>

      {/* Officers List with Reset Temporary Password */}
      <div className="space-y-3">
        <h2 className="text-lg font-semibold text-slate-900">Active Officers</h2>
        <div className="rounded-lg border border-slate-200 bg-white divide-y divide-slate-100">
          {users.map((u) => (
            <div key={u.id} className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
              <div>
                <p className="font-medium text-slate-900">
                  {u.first_name} {u.last_name}
                </p>
                <p className="text-xs text-slate-500">
                  {u.student_number} • {u.email}
                </p>
              </div>
              <button
                type="button"
                disabled={loading}
                onClick={async () => {
                  setLoading(true);
                  setErrorMsg(null);
                  setCreatedResult(null);
                  const res = await resetTempPasswordAction(u.id);
                  if (!res.ok) {
                    setErrorMsg(res.error ?? 'Failed to reset temporary password.');
                  } else if (res.tempPassword && res.email) {
                    setCreatedResult({ email: res.email, tempPassword: res.tempPassword });
                  }
                  setLoading(false);
                }}
                className="inline-flex items-center gap-1.5 rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                <KeyRound className="h-3.5 w-3.5" /> Reset temporary password
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
