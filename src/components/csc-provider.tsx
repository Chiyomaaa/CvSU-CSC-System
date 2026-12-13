'use client';

import React, { createContext, useContext, useMemo, useState } from 'react';
import {
  ACADEMIC_TERMS,
  ASSET_CUSTODY_LOGS,
  AUDIT_LOGS,
  COMMITTEES,
  DELIVERABLES,
  EVENT_ATTENDANCE,
  EVENTS,
  FINANCE_LEDGER,
  MEETING_MINUTES,
  ORG_ASSETS,
  ROLE_ASSIGNMENTS,
  RUNNING_PAPERS,
  TASKS,
  TERM_OBJECTIVES,
  USERS,
} from '@/lib/mock-data';
import {
  AcademicTerm,
  AssetCustodyLog,
  AuditLogEntry,
  Committee,
  Deliverable,
  EventAttendance,
  FinanceLedgerEntry,
  MeetingMinute,
  OrgAsset,
  OrgEvent,
  PermissionProfile,
  RunningPaper,
  Task,
  TaskStatus,
  TermObjective,
  TermRoleAssignment,
  User,
} from '@/lib/types';

interface CscContextValue {
  terms: AcademicTerm[];
  activeTerm: AcademicTerm;
  setActiveTermId: (id: string) => void;
  isReadOnly: boolean;
  users: User[];
  currentUser: User;
  setCurrentUserId: (id: string) => void;
  currentAssignment: TermRoleAssignment | undefined;
  currentProfile: PermissionProfile;
  committees: Committee[];
  roleAssignments: TermRoleAssignment[];
  objectives: TermObjective[];
  deliverables: Deliverable[];
  tasks: Task[];
  events: OrgEvent[];
  runningPapers: RunningPaper[];
  meetingMinutes: MeetingMinute[];
  attendance: EventAttendance[];
  financeLedger: FinanceLedgerEntry[];
  orgAssets: OrgAsset[];
  custodyLogs: AssetCustodyLog[];
  auditLogs: AuditLogEntry[];
  updateTaskStatus: (taskId: string, status: TaskStatus, proofUrl?: string) => void;
  addTask: (task: Omit<Task, 'id' | 'verified_by_user_id' | 'verified_at'>) => void;
  verifyDeliverable: (deliverableId: string, finalArtifactUrl: string) => void;
  addFinanceEntry: (entry: Omit<FinanceLedgerEntry, 'id' | 'created_at' | 'recorded_by_user_id' | 'approved_by_user_id' | 'audited_by_user_id'>) => void;
  advanceFinanceStatus: (entryId: string, nextStatus: 'APPROVED' | 'SETTLED' | 'REJECTED') => void;
  lockMinute: (minuteId: string) => void;
  advancePaperStatus: (paperId: string, nextStatus: RunningPaper['status'], remarks?: string) => void;
  scheduleEvent: (eventId: string) => { ok: boolean; error?: string };
  checkoutAsset: (assetId: string, borrowerUserId: string, eventId: string | null, expectedReturnAt: string, conditionOut: string) => void;
  returnAsset: (custodyId: string, conditionIn: string) => void;
  freezeActiveTerm: () => { ok: boolean; blockers: string[] };
}

const CscContext = createContext<CscContextValue | null>(null);

export function CscProvider({ children }: { children: React.ReactNode }) {
  const [terms, setTerms] = useState<AcademicTerm[]>(ACADEMIC_TERMS);
  const [activeTermId, setActiveTermId] = useState<string>('term-2627');
  const [currentUserId, setCurrentUserId] = useState<string>('u-pres');

  const [objectives] = useState<TermObjective[]>(TERM_OBJECTIVES);
  const [deliverables, setDeliverables] = useState<Deliverable[]>(DELIVERABLES);
  const [tasks, setTasks] = useState<Task[]>(TASKS);
  const [events, setEvents] = useState<OrgEvent[]>(EVENTS);
  const [runningPapers, setRunningPapers] = useState<RunningPaper[]>(RUNNING_PAPERS);
  const [meetingMinutes, setMeetingMinutes] = useState<MeetingMinute[]>(MEETING_MINUTES);
  const [attendance] = useState<EventAttendance[]>(EVENT_ATTENDANCE);
  const [financeLedger, setFinanceLedger] = useState<FinanceLedgerEntry[]>(FINANCE_LEDGER);
  const [orgAssets, setOrgAssets] = useState<OrgAsset[]>(ORG_ASSETS);
  const [custodyLogs, setCustodyLogs] = useState<AssetCustodyLog[]>(ASSET_CUSTODY_LOGS);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>(AUDIT_LOGS);

  const activeTerm = useMemo(
    () => terms.find((t) => t.id === activeTermId) ?? terms[0],
    [terms, activeTermId]
  );

  const isReadOnly = activeTerm.is_frozen || !activeTerm.is_active;

  const currentUser = useMemo(
    () => USERS.find((u) => u.id === currentUserId) ?? USERS[0],
    [currentUserId]
  );

  const currentAssignment = useMemo(
    () => ROLE_ASSIGNMENTS.find((ra) => ra.academic_term_id === activeTerm.id && ra.user_id === currentUser.id),
    [activeTerm.id, currentUser.id]
  );

  const currentProfile: PermissionProfile = currentUser.is_steward
    ? 'STEWARD'
    : currentAssignment?.profile ?? 'AFFAIRS_STAFF';

  const appendAudit = (
    table_name: string,
    record_id: string,
    action: 'INSERT' | 'UPDATE',
    old_state: Record<string, unknown> | null,
    new_state: Record<string, unknown> | null
  ) => {
    setAuditLogs((prev) => [
      {
        id: (prev[0]?.id ?? 100) + 1,
        table_name,
        record_id,
        action,
        performed_by_auth_id: currentUser.id,
        old_state,
        new_state,
        timestamp: new Date().toISOString(),
      },
      ...prev,
    ]);
  };

  const updateTaskStatus = (taskId: string, status: TaskStatus, proofUrl?: string) => {
    if (isReadOnly) return;
    setTasks((prev) =>
      prev.map((t) => {
        if (t.id !== taskId) return t;
        const nextProof = proofUrl !== undefined ? proofUrl : t.proof_attachment_url;
        if ((status === 'FOR_REVIEW' || status === 'VERIFIED') && (!nextProof || !nextProof.trim())) {
          return t;
        }
        appendAudit('tasks', t.id, 'UPDATE', { status: t.status }, { status });
        return {
          ...t,
          status,
          proof_attachment_url: nextProof,
          verified_by_user_id: status === 'VERIFIED' ? currentUser.id : t.verified_by_user_id,
          verified_at: status === 'VERIFIED' ? new Date().toISOString() : t.verified_at,
        };
      })
    );
  };

  const addTask = (task: Omit<Task, 'id' | 'verified_by_user_id' | 'verified_at'>) => {
    if (isReadOnly) return;
    const id = `task-${Date.now()}`;
    const newTask: Task = {
      ...task,
      id,
      verified_by_user_id: null,
      verified_at: null,
    };
    setTasks((prev) => [newTask, ...prev]);
    appendAudit('tasks', id, 'INSERT', null, { title: task.title, status: task.status });
  };

  const verifyDeliverable = (deliverableId: string, finalArtifactUrl: string) => {
    if (isReadOnly || !finalArtifactUrl.trim()) return;
    setDeliverables((prev) =>
      prev.map((d) => {
        if (d.id !== deliverableId) return d;
        appendAudit('deliverables', d.id, 'UPDATE', { status: d.status }, { status: 'VERIFIED' });
        return {
          ...d,
          final_artifact_url: finalArtifactUrl,
          status: 'VERIFIED',
          verified_by_user_id: currentUser.id,
          verified_at: new Date().toISOString(),
        };
      })
    );
  };

  const addFinanceEntry: CscContextValue['addFinanceEntry'] = (entry) => {
    if (isReadOnly) return;
    const id = `fin-${Date.now()}`;
    const newEntry: FinanceLedgerEntry = {
      ...entry,
      id,
      recorded_by_user_id: currentUser.id,
      approved_by_user_id: null,
      audited_by_user_id: null,
      created_at: new Date().toISOString(),
    };
    setFinanceLedger((prev) => [newEntry, ...prev]);
    appendAudit('finance_ledger', id, 'INSERT', null, {
      transaction_type: entry.transaction_type,
      amount: entry.amount,
      status: entry.status,
    });
  };

  const advanceFinanceStatus = (entryId: string, nextStatus: 'APPROVED' | 'SETTLED' | 'REJECTED') => {
    if (isReadOnly) return;
    setFinanceLedger((prev) =>
      prev.map((f) => {
        if (f.id !== entryId) return f;
        appendAudit('finance_ledger', f.id, 'UPDATE', { status: f.status }, { status: nextStatus });
        return {
          ...f,
          status: nextStatus,
          approved_by_user_id: nextStatus === 'APPROVED' ? currentUser.id : f.approved_by_user_id,
          audited_by_user_id: nextStatus === 'SETTLED' ? currentUser.id : f.audited_by_user_id,
        };
      })
    );
  };

  const lockMinute = (minuteId: string) => {
    if (isReadOnly) return;
    setMeetingMinutes((prev) =>
      prev.map((m) => {
        if (m.id !== minuteId || m.status === 'LOCKED') return m;
        appendAudit('meeting_minutes', m.id, 'UPDATE', { status: 'DRAFT' }, { status: 'LOCKED' });
        return {
          ...m,
          status: 'LOCKED',
          locked_by_user_id: currentUser.id,
          locked_at: new Date().toISOString(),
        };
      })
    );
  };

  const advancePaperStatus = (paperId: string, nextStatus: RunningPaper['status'], remarks?: string) => {
    if (isReadOnly) return;
    setRunningPapers((prev) =>
      prev.map((p) => {
        if (p.id !== paperId) return p;
        appendAudit('running_papers', p.id, 'UPDATE', { status: p.status }, { status: nextStatus });
        return {
          ...p,
          status: nextStatus,
          revision_remarks: remarks ?? p.revision_remarks,
        };
      })
    );
  };

  const scheduleEvent = (eventId: string) => {
    if (isReadOnly) return { ok: false, error: 'Active term is frozen/read-only.' };
    const approvedProposal = runningPapers.find(
      (p) => p.event_id === eventId && p.paper_type === 'ACTIVITY_PROPOSAL' && p.status === 'APPROVED'
    );
    if (!approvedProposal) {
      return {
        ok: false,
        error: 'Dependency Gate: Event cannot be SCHEDULED until an Activity Proposal for this event is APPROVED.',
      };
    }
    setEvents((prev) =>
      prev.map((e) => {
        if (e.id !== eventId) return e;
        appendAudit('events', e.id, 'UPDATE', { status: e.status }, { status: 'SCHEDULED' });
        return { ...e, status: 'SCHEDULED' };
      })
    );
    return { ok: true };
  };

  const checkoutAsset = (
    assetId: string,
    borrowerUserId: string,
    eventId: string | null,
    expectedReturnAt: string,
    conditionOut: string
  ) => {
    if (isReadOnly) return;
    const custId = `cust-${Date.now()}`;
    setOrgAssets((prev) =>
      prev.map((a) => (a.id === assetId ? { ...a, current_status: 'CHECKED_OUT' } : a))
    );
    setCustodyLogs((prev) => [
      {
        id: custId,
        asset_id: assetId,
        borrower_user_id: borrowerUserId,
        event_id: eventId,
        checked_out_at: new Date().toISOString(),
        expected_return_at: expectedReturnAt,
        returned_at: null,
        condition_out: conditionOut,
        condition_in: null,
        verified_by_user_id: currentUser.id,
      },
      ...prev,
    ]);
    appendAudit('asset_custody_logs', custId, 'INSERT', null, { asset_id: assetId, borrower_user_id: borrowerUserId });
  };

  const returnAsset = (custodyId: string, conditionIn: string) => {
    if (isReadOnly) return;
    const log = custodyLogs.find((c) => c.id === custodyId);
    if (!log) return;
    setCustodyLogs((prev) =>
      prev.map((c) =>
        c.id === custodyId
          ? { ...c, returned_at: new Date().toISOString(), condition_in: conditionIn, verified_by_user_id: currentUser.id }
          : c
      )
    );
    setOrgAssets((prev) =>
      prev.map((a) => (a.id === log.asset_id ? { ...a, current_status: 'AVAILABLE' } : a))
    );
    appendAudit('asset_custody_logs', custodyId, 'UPDATE', { returned_at: null }, { returned_at: new Date().toISOString() });
  };

  const freezeActiveTerm = () => {
    const blockers: string[] = [];
    const openTasks = tasks.filter((t) => t.status !== 'VERIFIED' && t.status !== 'CANCELLED');
    if (openTasks.length > 0) {
      blockers.push(`${openTasks.length} task(s) are not VERIFIED or CANCELLED.`);
    }
    const checkedOutAssets = orgAssets.filter((a) => a.current_status === 'CHECKED_OUT');
    if (checkedOutAssets.length > 0) {
      blockers.push(`${checkedOutAssets.length} asset(s) are still CHECKED_OUT.`);
    }
    const pendingFinance = financeLedger.filter((f) => f.status === 'PENDING' || f.status === 'APPROVED');
    if (pendingFinance.length > 0) {
      blockers.push(`${pendingFinance.length} finance ledger entry/entries are not SETTLED.`);
    }
    const unlockedMinutes = meetingMinutes.filter((m) => m.status !== 'LOCKED');
    if (unlockedMinutes.length > 0) {
      blockers.push(`${unlockedMinutes.length} meeting minute(s) are not LOCKED.`);
    }

    if (blockers.length > 0) {
      return { ok: false, blockers };
    }

    setTerms((prev) =>
      prev.map((t) => (t.id === activeTerm.id ? { ...t, is_frozen: true, is_active: false } : t))
    );
    appendAudit('academic_terms', activeTerm.id, 'UPDATE', { is_frozen: false }, { is_frozen: true });
    return { ok: true, blockers: [] };
  };

  return (
    <CscContext.Provider
      value={{
        terms,
        activeTerm,
        setActiveTermId,
        isReadOnly,
        users: USERS,
        currentUser,
        setCurrentUserId,
        currentAssignment,
        currentProfile,
        committees: COMMITTEES,
        roleAssignments: ROLE_ASSIGNMENTS,
        objectives,
        deliverables,
        tasks,
        events,
        runningPapers,
        meetingMinutes,
        attendance,
        financeLedger,
        orgAssets,
        custodyLogs,
        auditLogs,
        updateTaskStatus,
        addTask,
        verifyDeliverable,
        addFinanceEntry,
        advanceFinanceStatus,
        lockMinute,
        advancePaperStatus,
        scheduleEvent,
        checkoutAsset,
        returnAsset,
        freezeActiveTerm,
      }}
    >
      {children}
    </CscContext.Provider>
  );
}

export function useCsc() {
  const ctx = useContext(CscContext);
  if (!ctx) throw new Error('useCsc must be used inside CscProvider');
  return ctx;
}
