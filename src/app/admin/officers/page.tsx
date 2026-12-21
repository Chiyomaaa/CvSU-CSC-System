'use client';

import React, { useState } from 'react';
import { Check, Copy, Download, KeyRound, ShieldAlert, Upload, UserPlus } from 'lucide-react';
import { useCsc } from '@/components/csc-provider';
import { PermissionProfile, PositionType } from '@/lib/types';
import {
  addOfficerAction,
  bulkAddOfficersAction,
  resetTempPasswordAction,
  type BulkOfficerResultItem,
} from './actions';

const ROSTER_CSV_TEMPLATE = [
  'student_number,first_name,last_name,email,email_kind,committee_slug,position,profile',
  '2024-00001,Rham Kervin L.,Vida,rham.vida@cvsu.edu.ph,school,media-event,PHOTOGRAPHER,CREATIVE_STAFF',
  '2024-00002,John Naser R.,Emperador,john.emperador@cvsu.edu.ph,school,media-event,PHOTOGRAPHER,CREATIVE_STAFF',
  '2024-00003,Maria Shanara C.,Leonen,maria.leonen@cvsu.edu.ph,school,media-event,VIDEOGRAPHER,CREATIVE_STAFF',
  '2024-00004,Christian Xander C.,Testibia,christian.testibia@cvsu.edu.ph,school,media-event,EVENT_COORDINATOR,CREATIVE_STAFF',
  '2024-00005,Lalaine Grace V.,Tumagan,lalaine.tumagan@cvsu.edu.ph,school,media-event,EVENT_DESIGNER,CREATIVE_STAFF',
  '2024-00006,Jonalyn R.,Huganas,jonalyn.huganas@cvsu.edu.ph,school,media-event,EVENT_DESIGNER,CREATIVE_STAFF',
  '2024-00007,Ma. Nhatalie Mae C.,Eulalio,nhatalie.eulalio@cvsu.edu.ph,school,media-event,EVENT_DESIGNER,CREATIVE_STAFF',
  '2024-00008,Allyza,Salceda,allyza.salceda@cvsu.edu.ph,school,media-event,EVENT_DESIGNER,CREATIVE_STAFF',
  '2024-00009,Eliani Marie E.,Camantigue,eliani.camantigue@cvsu.edu.ph,school,media-event,EVENT_DESIGNER,CREATIVE_STAFF',
  '2024-00010,Jaira Althea S.,Leyva,jaira.leyva@cvsu.edu.ph,school,media-event,EVENT_DESIGNER,CREATIVE_STAFF',
  '2024-00011,Oswald Eilric G.,Jorvina,oswald.jorvina@cvsu.edu.ph,school,publicity,SOCIAL_MEDIA_MANAGER,CREATIVE_STAFF',
  '2024-00012,Lanz Ira T.,Estrella,lanz.estrella@cvsu.edu.ph,school,publicity,SCA_MANAGER,CREATIVE_STAFF',
  '2024-00013,Zoe Gold V.,Bronburac,zoe.bronburac@cvsu.edu.ph,school,publicity,LAYOUT_ARTIST,CREATIVE_STAFF',
  '2024-00014,Justine Avril O.,Vasquez,justine.vasquez@cvsu.edu.ph,school,publicity,LAYOUT_ARTIST,CREATIVE_STAFF',
  '2024-00015,Julian Sean,Querido,julian.querido@cvsu.edu.ph,school,publicity,CAPTION_WRITER,CREATIVE_STAFF',
  '2024-00016,Raya Jaynel S.,Liwanag,raya.liwanag@cvsu.edu.ph,school,internal-affairs,INTERNAL_AFFAIRS_OFFICER,AFFAIRS_STAFF',
  '2024-00017,Marishka Azynette N.,Aldea,marishka.aldea@cvsu.edu.ph,school,internal-affairs,INTERNAL_AFFAIRS_OFFICER,AFFAIRS_STAFF',
  '2024-00018,Jea-Mayn Nicole A.,Fernandez,jeamayn.fernandez@cvsu.edu.ph,school,external-affairs,EXTERNAL_AFFAIRS_OFFICER,AFFAIRS_STAFF',
  '2024-00019,Gene Lorenz,Sarmiento,gene.sarmiento@cvsu.edu.ph,school,external-affairs,EXTERNAL_AFFAIRS_OFFICER,AFFAIRS_STAFF',
  '2024-00020,Ronie P.,Javier Jr.,ronie.javier@cvsu.edu.ph,school,secretariat,SECRETARIAT_OFFICER,SECRETARIAT',
  '2024-00021,Yshan V.,Trampe,yshan.trampe@cvsu.edu.ph,school,secretariat,SECRETARIAT_OFFICER,SECRETARIAT',
  '2024-00022,Ma. Chloe Aderey B.,Molano,chloe.molano@cvsu.edu.ph,school,finance,FINANCE_STAFF,FINANCE_STAFF',
  '2024-00023,Rhaiza Valeen P.,Uy,rhaiza.uy@cvsu.edu.ph,school,finance,SPONSORSHIP_OFFICER,FINANCE_STAFF',
  '2024-00024,Charles Jordan D.,Nalaunan,charles.nalaunan@cvsu.edu.ph,school,finance,MEMBERSHIP_OFFICER,FINANCE_STAFF',
  '2024-00025,Vladimir Gvorgyan B.,Vega,vladimir.vega@cvsu.edu.ph,school,finance,PROPERTY_MANAGER,FINANCE_STAFF',
].join('\n');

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
  const [copied, setCopied] = useState(false);
  const [csvText, setCsvText] = useState('');
  const [bulkLoading, setBulkLoading] = useState(false);
  const [bulkResults, setBulkResults] = useState<BulkOfficerResultItem[] | null>(null);
  const [copiedBulkIndex, setCopiedBulkIndex] = useState<number | null>(null);
  const [copiedAllBulk, setCopiedAllBulk] = useState(false);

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
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Create officer / Reset password</h1>
        <p className="text-sm text-slate-500">
          Provision a new CSC officer or reset an existing officer&apos;s temporary password (72-hour expiry).
        </p>
      </div>

      {errorMsg && (
        <div className="rounded-md border border-red-200 bg-red-50 p-3 text-xs text-red-800">
          {errorMsg}
        </div>
      )}

      {createdResult && (
        <div className="rounded-md border border-emerald-300 bg-emerald-50 p-4 text-sm text-emerald-900 space-y-2">
          <p className="font-semibold">Temporary Password Ready: {createdResult.email}</p>
          <p className="text-xs">
            Shown once (expires in 72 hours) — copy and share it securely. They will be required to change it on first login.
          </p>
          <div className="flex items-center gap-2">
            <p className="flex-1 font-mono text-sm font-bold bg-white border border-emerald-200 rounded px-3 py-1.5 select-all">
              {createdResult.tempPassword}
            </p>
            <button
              type="button"
              onClick={async () => {
                await navigator.clipboard.writeText(createdResult.tempPassword);
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
              }}
              className="inline-flex items-center gap-1.5 rounded border border-emerald-300 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-100"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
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

      {/* Bulk CSV Import */}
      <div className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Bulk Import Officers (CSV)</h2>
            <p className="text-xs text-slate-500">
              Upload or paste CSV rows to provision multiple officers at once with 72-hour temporary passwords.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              const blob = new Blob([ROSTER_CSV_TEMPLATE], { type: 'text/csv;charset=utf-8;' });
              const url = URL.createObjectURL(blob);
              const link = document.createElement('a');
              link.href = url;
              link.download = 'csc-roster-template.csv';
              link.click();
              URL.revokeObjectURL(url);
            }}
            className="inline-flex items-center gap-1.5 rounded border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" /> Download Roster Template
          </button>
        </div>

        <div className="space-y-2">
          <input
            type="file"
            accept=".csv,text/csv"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              setCsvText(await file.text());
            }}
            className="block text-xs text-slate-600 file:mr-3 file:rounded file:border file:border-slate-300 file:bg-slate-50 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-slate-700 hover:file:bg-slate-100"
          />
          <textarea
            rows={6}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            placeholder="student_number,first_name,last_name,email,email_kind,committee_slug,position,profile"
            className="w-full rounded-md border border-slate-300 bg-white p-3 font-mono text-xs text-black"
          />
        </div>

        <button
          type="button"
          disabled={bulkLoading || !csvText.trim()}
          onClick={async () => {
            setBulkLoading(true);
            setErrorMsg(null);
            setBulkResults(null);
            const res = await bulkAddOfficersAction(csvText);
            if (!res.ok) {
              setErrorMsg(res.error ?? 'Bulk import failed.');
            } else if (res.results) {
              setBulkResults(res.results);
              await refresh();
            }
            setBulkLoading(false);
          }}
          className="inline-flex items-center gap-2 rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
        >
          <Upload className="h-4 w-4" />
          {bulkLoading ? 'Importing...' : 'Import & Generate Temp Passwords'}
        </button>

        {bulkResults && (
          <div className="space-y-2 pt-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-slate-700">
                Import Results ({bulkResults.filter((r) => r.ok).length}/{bulkResults.length} provisioned) — shown once:
              </p>
              {bulkResults.some((r) => r.ok && r.tempPassword) && (
                <button
                  type="button"
                  onClick={async () => {
                    const text = bulkResults
                      .filter((r) => r.ok && r.tempPassword)
                      .map((r) => `${r.name}\t${r.email}\t${r.tempPassword}`)
                      .join('\n');
                    await navigator.clipboard.writeText(text);
                    setCopiedAllBulk(true);
                    setTimeout(() => setCopiedAllBulk(false), 2000);
                  }}
                  className="inline-flex items-center gap-1 rounded border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-900 hover:bg-emerald-100"
                >
                  {copiedAllBulk ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedAllBulk ? 'Copied All' : 'Copy All Credentials'}
                </button>
              )}
            </div>
            <div className="rounded border border-slate-200 divide-y divide-slate-100 text-xs">
              {bulkResults.map((r, idx) => (
                <div key={`${r.lineNumber}-${r.email}`} className="flex flex-wrap items-center justify-between gap-2 p-2.5">
                  <div>
                    <span className="font-medium text-slate-900">{r.name || `Line ${r.lineNumber}`}</span>{' '}
                    <span className="text-slate-500">({r.email})</span>
                    {!r.ok && <p className="text-red-700 mt-0.5">{r.error}</p>}
                  </div>
                  {r.ok && r.tempPassword && (
                    <div className="flex items-center gap-2">
                      <code className="rounded bg-emerald-50 border border-emerald-200 px-2 py-0.5 font-mono font-semibold text-emerald-900 select-all">
                        {r.tempPassword}
                      </code>
                      <button
                        type="button"
                        onClick={async () => {
                          await navigator.clipboard.writeText(r.tempPassword!);
                          setCopiedBulkIndex(idx);
                          setTimeout(() => setCopiedBulkIndex(null), 1500);
                        }}
                        className="rounded border border-slate-300 px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                      >
                        {copiedBulkIndex === idx ? 'Copied' : 'Copy'}
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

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
