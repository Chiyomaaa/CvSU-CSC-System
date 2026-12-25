'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  KeyRound,
  MoreHorizontal,
  Search,
  ShieldAlert,
  Upload,
  UserPlus,
} from 'lucide-react';
import { useCsc } from '@/components/csc-provider';
import { Dialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { PermissionProfile, PositionType } from '@/lib/types';
import {
  addOfficerAction,
  bulkAddOfficersAction,
  resetTempPasswordAction,
  type BulkOfficerResultItem,
} from './actions';

type TabKey = 'create' | 'bulk' | 'list';

const PAGE_SIZE = 10;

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
  'PUBLIC_RELATIONS_OFFICER',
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
  'SYSTEM_ADMIN',
];

const PROFILES: PermissionProfile[] = [
  'EXEC_BOARD',
  'COMMITTEE_LEAD',
  'CREATIVE_STAFF',
  'SECRETARIAT',
  'FINANCE_STAFF',
  'AFFAIRS_STAFF',
];

const UPPERCASE_WORDS = new Set(['VP', 'SCA', 'CSC']);

function formatEnumLabel(raw: string | null | undefined): string {
  if (!raw) return 'Unassigned';
  return raw
    .split('_')
    .map((word) => {
      const upper = word.toUpperCase();
      if (UPPERCASE_WORDS.has(upper)) return upper;
      return upper.charAt(0) + upper.slice(1).toLowerCase();
    })
    .join(' ');
}

function normalizeName(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

export default function AddOfficerPage() {
  const { committees, users, roleAssignments, activeTerm, currentUser, currentProfile, refresh } =
    useCsc();
  const canManage = currentProfile === 'EXEC_BOARD' || currentProfile === 'STEWARD';

  const [activeTab, setActiveTab] = useState<TabKey>('create');

  // Create form state
  const [studentNumber, setStudentNumber] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [emailKind, setEmailKind] = useState<'school' | 'personal'>('school');
  const [position, setPosition] = useState<PositionType | ''>('');
  const [profile, setProfile] = useState<PermissionProfile | ''>('');
  const [committeeId, setCommitteeId] = useState<string>('');
  const [isSteward, setIsSteward] = useState(false);

  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmNameDup, setConfirmNameDup] = useState(false);
  const [bulkError, setBulkError] = useState<string | null>(null);
  const [listError, setListError] = useState<string | null>(null);

  // Temp password once-only modal
  const [tempPasswordModal, setTempPasswordModal] = useState<{
    email: string;
    tempPassword: string;
    title: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  // Bulk import state
  const [csvText, setCsvText] = useState('');
  const [bulkLoading, setBulkLoading] = useState(false);
  const [bulkResults, setBulkResults] = useState<BulkOfficerResultItem[] | null>(null);
  const [copiedBulkIndex, setCopiedBulkIndex] = useState<number | null>(null);
  const [copiedAllBulk, setCopiedAllBulk] = useState(false);

  // Active officers table state
  const [searchQuery, setSearchQuery] = useState('');
  const [committeeFilter, setCommitteeFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [resetTarget, setResetTarget] = useState<{ id: string; name: string } | null>(null);
  const [resetting, setResetting] = useState(false);
  const menuContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onMouseDown = (e: MouseEvent) => {
      if (menuContainerRef.current && !menuContainerRef.current.contains(e.target as Node)) {
        setOpenMenuId(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenuId(null);
    };
    document.addEventListener('mousedown', onMouseDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onMouseDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const officerRows = useMemo(() => {
    return users
      .map((u) => {
        const assignment = roleAssignments.find(
          (ra) => ra.academic_term_id === activeTerm.id && ra.user_id === u.id
        );
        const committee = committees.find((c) => c.id === assignment?.committee_id);
        const rawPos =
          (assignment as { position?: string } | undefined)?.position ??
          assignment?.position_title ??
          '';
        return {
          id: u.id,
          name: `${u.first_name} ${u.last_name}`.trim(),
          studentNumber: u.student_number,
          email: u.email,
          committeeId: committee?.id ?? 'governance',
          committeeName: committee?.name ?? 'Governance / All',
          positionLabel: formatEnumLabel(rawPos),
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [users, roleAssignments, activeTerm.id, committees]);

  const filteredOfficers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return officerRows.filter((row) => {
      if (committeeFilter !== 'all' && row.committeeId !== committeeFilter) return false;
      if (!q) return true;
      return (
        row.name.toLowerCase().includes(q) ||
        (row.studentNumber ?? '').toLowerCase().includes(q) ||
        row.email.toLowerCase().includes(q)
      );
    });
  }, [officerRows, searchQuery, committeeFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredOfficers.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * PAGE_SIZE;
  const pagedOfficers = filteredOfficers.slice(startIdx, startIdx + PAGE_SIZE);
  const showingFrom = filteredOfficers.length === 0 ? 0 : startIdx + 1;
  const showingTo = Math.min(startIdx + PAGE_SIZE, filteredOfficers.length);

  // Duplicate checks for create form
  const duplicateStudentNumber = useMemo(() => {
    const val = studentNumber.trim().toLowerCase();
    if (!val) return null;
    return users.find((u) => (u.student_number ?? '').trim().toLowerCase() === val) ?? null;
  }, [studentNumber, users]);

  const duplicateEmail = useMemo(() => {
    const val = email.trim().toLowerCase();
    if (!val) return null;
    return users.find((u) => u.email.trim().toLowerCase() === val) ?? null;
  }, [email, users]);

  const closeNameMatches = useMemo(() => {
    const normFirst = normalizeName(firstName);
    const normLast = normalizeName(lastName);
    if (!normFirst || !normLast) return [];
    const full = `${normFirst} ${normLast}`;
    return users.filter((u) => {
      const existingFull = normalizeName(`${u.first_name} ${u.last_name}`);
      const existingLast = normalizeName(u.last_name);
      return (
        existingFull === full ||
        (existingLast === normLast &&
          (normalizeName(u.first_name).startsWith(normFirst) ||
            normFirst.startsWith(normalizeName(u.first_name))))
      );
    });
  }, [firstName, lastName, users]);

  if (!canManage) {
    return (
      <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-800">
        <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
        <div>
          <p className="font-semibold">Access Denied</p>
          <p className="mt-1">Only Exec Board and System Stewards can provision new officers.</p>
        </div>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const missing: string[] = [];
    if (!studentNumber.trim()) missing.push('Student Number');
    if (!email.trim()) missing.push('Email');
    if (!firstName.trim()) missing.push('First Name');
    if (!lastName.trim()) missing.push('Last Name');
    if (!position) missing.push('Position');
    if (!profile) missing.push('Role');

    if (missing.length > 0) {
      setFormError(`Please complete the required fields: ${missing.join(', ')}.`);
      return;
    }

    if (duplicateStudentNumber) {
      setFormError(
        `Student number "${studentNumber.trim()}" already belongs to ${duplicateStudentNumber.first_name} ${duplicateStudentNumber.last_name}.`
      );
      return;
    }

    if (duplicateEmail) {
      setFormError(
        `Email "${email.trim()}" already belongs to ${duplicateEmail.first_name} ${duplicateEmail.last_name}.`
      );
      return;
    }

    if (closeNameMatches.length > 0 && !confirmNameDup) {
      setConfirmNameDup(true);
      return;
    }

    setLoading(true);
    const res = await addOfficerAction({
      student_number: studentNumber,
      first_name: firstName,
      last_name: lastName,
      email,
      email_kind: emailKind,
      position: position as PositionType,
      profile: profile as PermissionProfile,
      committee_id: committeeId || null,
      is_steward: isSteward,
    });

    if (!res.ok) {
      setFormError(res.error ?? 'Failed to add officer.');
    } else if (res.tempPassword && res.email) {
      setTempPasswordModal({
        email: res.email,
        tempPassword: res.tempPassword,
        title: 'Officer Account Created',
      });
      setCopied(false);
      setStudentNumber('');
      setFirstName('');
      setLastName('');
      setEmail('');
      setPosition('');
      setProfile('');
      setCommitteeId('');
      setIsSteward(false);
      setConfirmNameDup(false);
      await refresh();
    }
    setLoading(false);
  };

  const handleConfirmResetPassword = async () => {
    if (!resetTarget) return;
    setResetting(true);
    setListError(null);
    const res = await resetTempPasswordAction(resetTarget.id);
    setResetting(false);
    setResetTarget(null);

    if (!res.ok) {
      setListError(res.error ?? 'Failed to reset temporary password.');
    } else if (res.tempPassword && res.email) {
      setCopied(false);
      setTempPasswordModal({
        email: res.email,
        tempPassword: res.tempPassword,
        title: 'Temporary Password Reset',
      });
    }
  };

  const tabs: { key: TabKey; label: string; count?: number }[] = [
    { key: 'create', label: 'Add officer' },
    { key: 'bulk', label: 'Bulk import (CSV)' },
    { key: 'list', label: 'Active officers', count: users.length },
  ];

  const inputClass =
    'w-full rounded-lg border border-[var(--border-color)] bg-[var(--surface-muted)] px-3 py-2 text-sm text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--focus)]';

  return (
    <div className="w-full max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[var(--foreground)]">
          Officer Management
        </h1>
        <p className="mt-0.5 text-sm text-[var(--muted)]">
          Provision officers, import a CSV roster, or reset temporary passwords (72-hour expiry).
        </p>
      </div>

      {/* Tabs */}
      <div
        role="tablist"
        aria-label="Officer management sections"
        className="inline-flex max-w-full flex-wrap items-center gap-1 rounded-full border border-[var(--border-color)] bg-[var(--surface)] p-1"
      >
        {tabs.map((tab) => {
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.key)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                active
                  ? 'bg-[var(--accent)] text-[var(--accent-foreground)]'
                  : 'text-[var(--muted)] hover:text-[var(--foreground)]'
              }`}
            >
              {tab.label}
              {typeof tab.count === 'number' && (
                <span
                  className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] ${
                    active
                      ? 'bg-[var(--accent-foreground)]/15 text-[var(--accent-foreground)]'
                      : 'bg-[var(--surface-muted)] text-[var(--muted)]'
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Tab 1: Add Officer */}
      {activeTab === 'create' && (
        <form
          onSubmit={handleSubmit}
          noValidate
          className="max-w-2xl space-y-4 rounded-2xl border border-[var(--border-color)] bg-[var(--surface)] p-5 shadow-xs"
        >
          <p className="text-xs text-[var(--muted)]">
            Fields marked with <span className="text-red-600">*</span> are required.
          </p>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="officer-student-number"
                className="mb-1 block text-xs font-medium text-[var(--foreground)]"
              >
                Student Number <span className="text-red-600">*</span>
              </label>
              <input
                id="officer-student-number"
                type="text"
                value={studentNumber}
                onChange={(e) => {
                  setStudentNumber(e.target.value);
                  setFormError(null);
                }}
                placeholder="2024-00123"
                className={inputClass}
              />
              {duplicateStudentNumber && (
                <p className="mt-1 text-xs text-red-600">
                  Already assigned to {duplicateStudentNumber.first_name}{' '}
                  {duplicateStudentNumber.last_name}.
                </p>
              )}
            </div>
            <div>
              <label
                htmlFor="officer-email"
                className="mb-1 block text-xs font-medium text-[var(--foreground)]"
              >
                Email <span className="text-red-600">*</span>
              </label>
              <input
                id="officer-email"
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setFormError(null);
                }}
                placeholder="officer@cvsu.edu.ph"
                className={inputClass}
              />
              {duplicateEmail && (
                <p className="mt-1 text-xs text-red-600">
                  Already assigned to {duplicateEmail.first_name} {duplicateEmail.last_name}.
                </p>
              )}
            </div>
            <div>
              <label
                htmlFor="officer-first-name"
                className="mb-1 block text-xs font-medium text-[var(--foreground)]"
              >
                First Name <span className="text-red-600">*</span>
              </label>
              <input
                id="officer-first-name"
                type="text"
                value={firstName}
                onChange={(e) => {
                  setFirstName(e.target.value);
                  setConfirmNameDup(false);
                  setFormError(null);
                }}
                placeholder="Juan"
                className={inputClass}
              />
            </div>
            <div>
              <label
                htmlFor="officer-last-name"
                className="mb-1 block text-xs font-medium text-[var(--foreground)]"
              >
                Last Name <span className="text-red-600">*</span>
              </label>
              <input
                id="officer-last-name"
                type="text"
                value={lastName}
                onChange={(e) => {
                  setLastName(e.target.value);
                  setConfirmNameDup(false);
                  setFormError(null);
                }}
                placeholder="Dela Cruz"
                className={inputClass}
              />
            </div>
            <div>
              <label
                htmlFor="officer-email-kind"
                className="mb-1 block text-xs font-medium text-[var(--foreground)]"
              >
                Email Kind
              </label>
              <select
                id="officer-email-kind"
                value={emailKind}
                onChange={(e) => setEmailKind(e.target.value as 'school' | 'personal')}
                className={inputClass}
              >
                <option value="school">School</option>
                <option value="personal">Personal</option>
              </select>
            </div>
            <div>
              <label
                htmlFor="officer-committee"
                className="mb-1 block text-xs font-medium text-[var(--foreground)]"
              >
                Committee (Optional)
              </label>
              <select
                id="officer-committee"
                value={committeeId}
                onChange={(e) => setCommitteeId(e.target.value)}
                className={inputClass}
              >
                <option value="">Select committee... (None / Governance)</option>
                {committees.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="officer-position"
                className="mb-1 block text-xs font-medium text-[var(--foreground)]"
              >
                Position <span className="text-red-600">*</span>
              </label>
              <select
                id="officer-position"
                value={position}
                onChange={(e) => {
                  setPosition(e.target.value as PositionType | '');
                  setFormError(null);
                }}
                className={inputClass}
              >
                <option value="">Select position...</option>
                {POSITIONS.map((p) => (
                  <option key={p} value={p}>
                    {formatEnumLabel(p)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="officer-role"
                className="mb-1 block text-xs font-medium text-[var(--foreground)]"
              >
                Role <span className="text-red-600">*</span>
              </label>
              <select
                id="officer-role"
                value={profile}
                onChange={(e) => {
                  setProfile(e.target.value as PermissionProfile | '');
                  setFormError(null);
                }}
                className={inputClass}
              >
                <option value="">Select role...</option>
                {PROFILES.map((pr) => (
                  <option key={pr} value={pr}>
                    {formatEnumLabel(pr)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs font-medium text-[var(--foreground)]">
            <input
              type="checkbox"
              checked={isSteward}
              disabled={!currentUser.is_steward}
              onChange={(e) => setIsSteward(e.target.checked)}
              className="rounded border-[var(--border-color)] disabled:opacity-50"
            />
            System Steward (Steward only)
          </label>

          {closeNameMatches.length > 0 && (
            <div className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <div>
                <p className="font-semibold">Possible duplicate officer name</p>
                <p className="mt-0.5">
                  Matches:{' '}
                  {closeNameMatches
                    .map((u) => `${u.first_name} ${u.last_name} (${u.student_number})`)
                    .join(', ')}
                  . Click again to confirm if this is a different person.
                </p>
              </div>
            </div>
          )}

          {formError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800"
            >
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <span>{formError}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-full bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-foreground)] transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            <UserPlus className="h-4 w-4" />
            {loading
              ? 'Provisioning...'
              : confirmNameDup && closeNameMatches.length > 0
              ? 'Create officer anyway'
              : 'Create Officer Account'}
          </button>
        </form>
      )}

      {/* Tab 2: Bulk Import (CSV) */}
      {activeTab === 'bulk' && (
        <div className="max-w-3xl space-y-4 rounded-2xl border border-[var(--border-color)] bg-[var(--surface)] p-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-[var(--foreground)]">
                Bulk Import Officers (CSV)
              </h2>
              <p className="text-xs text-[var(--muted)]">
                Upload or paste CSV rows to provision multiple officers at once with 72-hour
                temporary passwords.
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
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-color)] bg-[var(--surface-muted)] px-3 py-1.5 text-xs font-medium text-[var(--foreground)] hover:bg-[var(--border-color)]/60"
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
              className="block text-xs text-[var(--muted)] file:mr-3 file:rounded-full file:border file:border-[var(--border-color)] file:bg-[var(--surface-muted)] file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-[var(--foreground)] hover:file:bg-[var(--border-color)]/60"
            />
            <textarea
              rows={6}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              placeholder="student_number,first_name,last_name,email,email_kind,committee_slug,position,profile"
              className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--surface-muted)] p-3 font-mono text-xs text-[var(--foreground)]"
            />
          </div>

          {bulkError && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800"
            >
              {bulkError}
            </div>
          )}

          <button
            type="button"
            disabled={bulkLoading || !csvText.trim()}
            onClick={async () => {
              setBulkLoading(true);
              setBulkError(null);
              setBulkResults(null);
              const res = await bulkAddOfficersAction(csvText);
              if (!res.ok) {
                setBulkError(res.error ?? 'Bulk import failed.');
              } else if (res.results) {
                setBulkResults(res.results);
                await refresh();
              }
              setBulkLoading(false);
            }}
            className="inline-flex items-center gap-2 rounded-full bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-foreground)] transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            <Upload className="h-4 w-4" />
            {bulkLoading ? 'Importing...' : 'Import & Generate Temp Passwords'}
          </button>

          {bulkResults && (
            <div className="space-y-2 pt-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[var(--foreground)]">
                  Import Results ({bulkResults.filter((r) => r.ok).length}/{bulkResults.length}{' '}
                  provisioned) - shown once:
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
                    className="inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-900 hover:bg-emerald-100"
                  >
                    {copiedAllBulk ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copiedAllBulk ? 'Copied All' : 'Copy All Credentials'}
                  </button>
                )}
              </div>
              <div className="divide-y divide-[var(--border-color)] rounded-xl border border-[var(--border-color)] text-xs">
                {bulkResults.map((r, idx) => (
                  <div
                    key={`${r.lineNumber}-${r.email}`}
                    className="flex flex-wrap items-center justify-between gap-2 p-2.5"
                  >
                    <div className="min-w-0">
                      <span className="font-medium text-[var(--foreground)]">
                        {r.name || `Line ${r.lineNumber}`}
                      </span>{' '}
                      <span className="text-[var(--muted)]">({r.email})</span>
                      {!r.ok && <p className="mt-0.5 text-red-600">{r.error}</p>}
                    </div>
                    {r.ok && r.tempPassword && (
                      <div className="flex items-center gap-2">
                        <code className="select-all rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono font-semibold text-emerald-900">
                          {r.tempPassword}
                        </code>
                        <button
                          type="button"
                          onClick={async () => {
                            await navigator.clipboard.writeText(r.tempPassword!);
                            setCopiedBulkIndex(idx);
                            setTimeout(() => setCopiedBulkIndex(null), 1500);
                          }}
                          className="rounded border border-[var(--border-color)] px-2 py-0.5 text-[11px] font-medium text-[var(--foreground)] hover:bg-[var(--surface-muted)]"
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
      )}

      {/* Tab 3: Active Officers */}
      {activeTab === 'list' && (
        <div className="space-y-4">
          {listError && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800"
            >
              {listError}
            </div>
          )}

          {/* Filters */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--muted)]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPage(1);
                }}
                placeholder="Search name, student no., or email..."
                aria-label="Search officers"
                className="w-full rounded-full border border-[var(--border-color)] bg-[var(--surface)] py-1.5 pr-3 pl-9 text-xs text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--focus)]"
              />
            </div>

            <div className="flex items-center gap-2">
              <label
                htmlFor="officers-committee-filter"
                className="text-xs font-medium text-[var(--muted)]"
              >
                Committee:
              </label>
              <select
                id="officers-committee-filter"
                value={committeeFilter}
                onChange={(e) => {
                  setCommitteeFilter(e.target.value);
                  setPage(1);
                }}
                className="rounded-lg border border-[var(--border-color)] bg-[var(--surface)] px-3 py-1.5 text-xs font-medium text-[var(--foreground)]"
              >
                <option value="all">All Committees</option>
                {committees.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
                <option value="governance">Governance / All</option>
              </select>
            </div>
          </div>

          {/* Compact Table */}
          <div
            ref={menuContainerRef}
            className="overflow-hidden rounded-2xl border border-[var(--border-color)] bg-[var(--surface)] shadow-xs"
          >
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-xs">
                <thead className="border-b border-[var(--border-color)] bg-[var(--surface-muted)]/70 text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">
                  <tr>
                    <th className="px-4 py-2.5">Name</th>
                    <th className="px-4 py-2.5">Committee</th>
                    <th className="px-4 py-2.5">Position</th>
                    <th className="px-4 py-2.5">Email</th>
                    <th className="w-12 px-4 py-2.5 text-right">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-color)]">
                  {pagedOfficers.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-sm text-[var(--muted)]">
                        No officers match your search or filter.
                      </td>
                    </tr>
                  ) : (
                    pagedOfficers.map((row) => (
                      <tr
                        key={row.id}
                        className="transition-colors hover:bg-[var(--surface-muted)]/40"
                      >
                        <td className="whitespace-nowrap px-4 py-2 font-medium text-[var(--foreground)]">
                          {row.name}
                        </td>
                        <td className="whitespace-nowrap px-4 py-2 text-[var(--muted)]">
                          {row.committeeName}
                        </td>
                        <td className="whitespace-nowrap px-4 py-2 text-[var(--foreground)]">
                          {row.positionLabel}
                        </td>
                        <td className="whitespace-nowrap px-4 py-2 text-[var(--muted)]">
                          {row.email}
                        </td>
                        <td className="relative px-4 py-2 text-right">
                          <button
                            type="button"
                            aria-label={`Actions for ${row.name}`}
                            aria-expanded={openMenuId === row.id}
                            aria-haspopup="menu"
                            onClick={() =>
                              setOpenMenuId((prev) => (prev === row.id ? null : row.id))
                            }
                            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[var(--muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)]"
                          >
                            <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
                          </button>

                          {openMenuId === row.id && (
                            <div
                              role="menu"
                              className="absolute right-4 top-9 z-20 w-44 rounded-xl border border-[var(--border-color)] bg-[var(--surface)] p-1 shadow-lg"
                            >
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  setListError(null);
                                  setResetTarget({ id: row.id, name: row.name });
                                }}
                                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-[var(--foreground)] hover:bg-[var(--surface-muted)]"
                              >
                                <KeyRound className="h-3.5 w-3.5 text-[var(--muted)]" aria-hidden="true" />
                                Reset password
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-color)] px-4 py-2.5 text-xs text-[var(--muted)]">
              <span>
                Showing {showingFrom}-{showingTo} of {filteredOfficers.length}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 rounded-full border border-[var(--border-color)] bg-[var(--surface)] px-2.5 py-1 font-medium text-[var(--foreground)] hover:bg-[var(--surface-muted)] disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  Prev
                </button>
                <span className="px-1 font-mono text-[11px]">
                  {safePage} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="inline-flex items-center gap-1 rounded-full border border-[var(--border-color)] bg-[var(--surface)] px-2.5 py-1 font-medium text-[var(--foreground)] hover:bg-[var(--surface-muted)] disabled:opacity-40"
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Reset Password Confirmation Dialog */}
      <Dialog
        open={resetTarget !== null}
        onClose={() => {
          if (!resetting) setResetTarget(null);
        }}
        title="Confirm password reset"
        footer={
          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              disabled={resetting}
              onClick={() => setResetTarget(null)}
            >
              Cancel
            </Button>
            <Button variant="danger" disabled={resetting} onClick={handleConfirmResetPassword}>
              {resetting ? 'Resetting...' : 'Reset password'}
            </Button>
          </div>
        }
      >
        <p className="text-sm text-[var(--foreground)]">
          Reset password for <strong>{resetTarget?.name}</strong>? Their current password will stop
          working.
        </p>
      </Dialog>

      {/* Temporary Password Once-Only Modal */}
      <Dialog
        open={tempPasswordModal !== null}
        onClose={() => {
          setTempPasswordModal(null);
          setCopied(false);
        }}
        title={tempPasswordModal?.title ?? 'Temporary Password'}
        footer={
          <div className="flex justify-end">
            <Button
              onClick={() => {
                setTempPasswordModal(null);
                setCopied(false);
              }}
            >
              Done
            </Button>
          </div>
        }
      >
        {tempPasswordModal && (
          <div className="space-y-3 text-sm">
            <p className="text-[var(--foreground)]">
              Temporary password for <strong>{tempPasswordModal.email}</strong>:
            </p>
            <div className="flex items-center gap-2">
              <code className="flex-1 select-all rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 font-mono text-sm font-bold text-emerald-900">
                {tempPasswordModal.tempPassword}
              </code>
              <button
                type="button"
                onClick={async () => {
                  await navigator.clipboard.writeText(tempPasswordModal.tempPassword);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-color)] bg-[var(--surface-muted)] px-3 py-2 text-xs font-semibold text-[var(--foreground)] hover:bg-[var(--border-color)]/60"
              >
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
            <p className="text-xs text-[var(--muted)]">
              This password is shown only once and expires in 72 hours. It will not be visible again
              after you close this dialog. They will be required to change it on first login.
            </p>
          </div>
        )}
      </Dialog>
    </div>
  );
}
