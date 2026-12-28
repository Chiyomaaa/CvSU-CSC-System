'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { EMPTY_WORKSPACE_DATA, fetchWorkspaceData, type WorkspaceData } from '@/lib/data/queries';
import { type ViewAsState } from '@/lib/view-as';
import {
  AcademicTerm,
  AssetCustodyLog,
  AuditLogEntry,
  CalendarEntry,
  CalendarEntryType,
  Committee,
  Deliverable,
  EventAttendance,
  FinanceLedgerEntry,
  MeetingMinute,
  NotificationItem,
  OrgAsset,
  OrgEvent,
  PaperType,
  PermissionProfile,
  RunningPaper,
  Task,
  TaskStatus,
  TermObjective,
  TermRoleAssignment,
  User,
  UserBirthday,
} from '@/lib/types';

interface CscContextValue {
  loading: boolean;
  refresh: () => Promise<void>;
  terms: AcademicTerm[];
  activeTerm: AcademicTerm;
  setActiveTermId: (id: string) => void;
  isReadOnly: boolean;
  users: User[];
  currentUser: User;
  currentAssignment: TermRoleAssignment | undefined;
  currentProfile: PermissionProfile | 'STEWARD' | 'NO_ACCESS';
  canViewAs: boolean;
  viewAs: ViewAsState | null;
  setViewAs: (next: ViewAsState) => Promise<{ ok: boolean; error?: string }>;
  exitViewAs: () => Promise<void>;
  workspaceErrors: string[];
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
  notifications: NotificationItem[];
  wikiPages: { id: string; slug: string; title: string }[];
  calendarEntries: CalendarEntry[];
  userBirthdays: UserBirthday[];
  addCalendarEntry: (input: {
    entry_type: CalendarEntryType;
    title: string;
    start_date: string;
    end_date?: string | null;
    notes?: string | null;
  }) => Promise<{ ok: boolean; error?: string }>;
  deleteCalendarEntry: (id: string) => Promise<{ ok: boolean; error?: string }>;
  saveMyBirthday: (input: {
    birth_month: number;
    birth_day: number;
    is_hidden: boolean;
  }) => Promise<{ ok: boolean; error?: string }>;
  deleteMyBirthday: () => Promise<{ ok: boolean; error?: string }>;
  markNotificationRead: (id: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  addObjective: (title: string, description: string) => Promise<{ ok: boolean; error?: string }>;
  addDeliverable: (
    objectiveId: string,
    committeeId: string,
    title: string,
    description: string
  ) => Promise<{ ok: boolean; error?: string }>;
  cancelDeliverable: (deliverableId: string) => Promise<{ ok: boolean; error?: string }>;
  addEvent: (title: string, eventDate: string, location: string) => Promise<{ ok: boolean; error?: string }>;
  cancelEvent: (eventId: string) => Promise<{ ok: boolean; error?: string }>;
  updateTaskStatus: (taskId: string, status: TaskStatus, proofUrl?: string) => Promise<{ ok: boolean; error?: string }>;
  addTask: (task: Omit<Task, 'id' | 'verified_by_user_id' | 'verified_at'>) => Promise<{ ok: boolean; error?: string }>;
  addPaper: (input: { title: string; paper_type: PaperType; google_doc_url: string }) => Promise<{ ok: boolean; error?: string }>;
  privacyAcknowledged: boolean | null;
  verifyDeliverable: (deliverableId: string, finalArtifactUrl: string) => Promise<{ ok: boolean; error?: string }>;
  addFinanceEntry: (
    entry: Omit<
      FinanceLedgerEntry,
      'id' | 'created_at' | 'recorded_by_user_id' | 'approved_by_user_id' | 'audited_by_user_id'
    >
  ) => Promise<void>;
  advanceFinanceStatus: (entryId: string, nextStatus: 'APPROVED' | 'SETTLED' | 'REJECTED') => Promise<void>;
  lockMinute: (minuteId: string) => Promise<void>;
  advancePaperStatus: (paperId: string, nextStatus: RunningPaper['status'], remarks?: string) => Promise<void>;
  scheduleEvent: (eventId: string) => Promise<{ ok: boolean; error?: string }>;
  checkoutAsset: (
    assetId: string,
    borrowerUserId: string,
    eventId: string | null,
    expectedReturnAt: string,
    conditionOut: string
  ) => Promise<void>;
  returnAsset: (custodyId: string, conditionIn: string) => Promise<void>;
  freezeActiveTerm: () => Promise<{ ok: boolean; blockers: string[] }>;
}

const FALLBACK_TERM: AcademicTerm = {
  id: '',
  name: 'Loading...',
  short_code: '...',
  start_date: '',
  end_date: '',
  is_active: false,
  is_frozen: true,
};

const FALLBACK_USER: User = {
  id: '',
  student_number: null,
  first_name: 'Guest',
  last_name: '',
  email: '',
  is_steward: false,
};

const CscContext = createContext<CscContextValue | null>(null);

export function CscProvider({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [terms, setTerms] = useState<AcademicTerm[]>([]);
  const [activeTermId, setActiveTermId] = useState<string>('');
  const [users, setUsers] = useState<User[]>([]);
  const [currentUser, setCurrentUser] = useState<User>(FALLBACK_USER);
  const [committees, setCommittees] = useState<Committee[]>([]);
  const [roleAssignments, setRoleAssignments] = useState<TermRoleAssignment[]>([]);
  const [objectives, setObjectives] = useState<TermObjective[]>([]);
  const [deliverables, setDeliverables] = useState<Deliverable[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [events, setEvents] = useState<OrgEvent[]>([]);
  const [runningPapers, setRunningPapers] = useState<RunningPaper[]>([]);
  const [meetingMinutes, setMeetingMinutes] = useState<MeetingMinute[]>([]);
  const [attendance, setAttendance] = useState<EventAttendance[]>([]);
  const [financeLedger, setFinanceLedger] = useState<FinanceLedgerEntry[]>([]);
  const [orgAssets, setOrgAssets] = useState<OrgAsset[]>([]);
  const [custodyLogs, setCustodyLogs] = useState<AssetCustodyLog[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [wikiPages, setWikiPages] = useState<{ id: string; slug: string; title: string }[]>([]);
  const [calendarEntries, setCalendarEntries] = useState<CalendarEntry[]>([]);
  const [userBirthdays, setUserBirthdays] = useState<UserBirthday[]>([]);
  const [privacyAcknowledged, setPrivacyAcknowledged] = useState<boolean | null>(null);
  const [workspaceErrors, setWorkspaceErrors] = useState<string[]>([]);
  const [canViewAs, setCanViewAs] = useState(false);
  const [viewAs, setViewAsState] = useState<ViewAsState | null>(null);
  const fetchSeqRef = useRef(0);

  const fetchViewAsState = useCallback(async () => {
    try {
      const res = await fetch('/api/view-as', { cache: 'no-store' });
      if (!res.ok) {
        setCanViewAs(false);
        setViewAsState(null);
        return;
      }
      const body = (await res.json()) as { canViewAs?: boolean; viewAs?: ViewAsState | null };
      setCanViewAs(Boolean(body.canViewAs));
      setViewAsState(body.canViewAs ? body.viewAs ?? null : null);
    } catch {
      setCanViewAs(false);
      setViewAsState(null);
    }
  }, []);

  const applyWorkspaceData = useCallback((data: WorkspaceData) => {
    setTerms(data.terms);
    setUsers(data.users);
    setCurrentUser(data.currentUser ?? FALLBACK_USER);
    setCommittees(data.committees);
    setRoleAssignments(data.roleAssignments);
    setObjectives(data.objectives);
    setDeliverables(data.deliverables);
    setTasks(data.tasks);
    setEvents(data.events);
    setRunningPapers(data.runningPapers);
    setMeetingMinutes(data.meetingMinutes);
    setAttendance(data.attendance);
    setFinanceLedger(data.financeLedger);
    setOrgAssets(data.orgAssets);
    setCustodyLogs(data.custodyLogs);
    setAuditLogs(data.auditLogs);
    setNotifications(data.notifications);
    setWikiPages(data.wikiPages);
    setCalendarEntries(data.calendarEntries);
    setUserBirthdays(data.userBirthdays);
    setPrivacyAcknowledged(data.privacyAcknowledged);
    setWorkspaceErrors(data.errors);
    setActiveTermId((prev) => {
      if (data.terms.length === 0) return '';
      if (prev && data.terms.some((t) => t.id === prev)) return prev;
      return data.terms.find((t) => t.is_active)?.id ?? data.terms[0]?.id ?? '';
    });
  }, []);

  const clearWorkspaceData = useCallback(() => {
    fetchSeqRef.current += 1;
    applyWorkspaceData(EMPTY_WORKSPACE_DATA);
    setCanViewAs(false);
    setViewAsState(null);
    setLoading(false);
  }, [applyWorkspaceData]);

  const refresh = useCallback(async () => {
    const seq = ++fetchSeqRef.current;
    setLoading(true);
    const data = await fetchWorkspaceData();
    if (seq !== fetchSeqRef.current) return;
    applyWorkspaceData(data);
    void fetchViewAsState();
    setLoading(false);
  }, [applyWorkspaceData, fetchViewAsState]);

  useEffect(() => {
    let active = true;
    const seq = ++fetchSeqRef.current;
    fetchWorkspaceData().then((data) => {
      if (!active || seq !== fetchSeqRef.current) return;
      applyWorkspaceData(data);
      void fetchViewAsState();
      setLoading(false);
    });

    const supabase = createClient();
    if (!supabase) {
      return () => {
        active = false;
      };
    }

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (!active) return;
      if (event === 'SIGNED_OUT') {
        clearWorkspaceData();
        return;
      }
      if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') {
        void refresh();
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [applyWorkspaceData, clearWorkspaceData, fetchViewAsState, refresh]);

  const activeTerm = useMemo(
    () => terms.find((t) => t.id === activeTermId) ?? terms[0] ?? FALLBACK_TERM,
    [terms, activeTermId]
  );

  const setViewAs = useCallback(async (next: ViewAsState) => {
    try {
      const res = await fetch('/api/view-as', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(next),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string; viewAs?: ViewAsState | null };
      if (!res.ok) {
        return { ok: false, error: body.error ?? 'Could not switch role.' };
      }
      setViewAsState(body.viewAs ?? next);
      return { ok: true };
    } catch {
      return { ok: false, error: 'Unable to reach the server.' };
    }
  }, []);

  const exitViewAs = useCallback(async () => {
    try {
      await fetch('/api/view-as', { method: 'DELETE' });
    } finally {
      setViewAsState(null);
    }
  }, []);

  const isViewingAs = viewAs !== null;
  const isReadOnly = isViewingAs || activeTerm.is_frozen || !activeTerm.is_active;

  const realAssignment = useMemo(
    () => roleAssignments.find((ra) => ra.academic_term_id === activeTerm.id && ra.user_id === currentUser.id),
    [roleAssignments, activeTerm.id, currentUser.id]
  );

  const currentAssignment = useMemo<TermRoleAssignment | undefined>(() => {
    if (!viewAs) return realAssignment;
    if (viewAs.profile === 'NO_ACCESS') return undefined;
    return {
      id: 'view-as-synthetic',
      academic_term_id: activeTerm.id,
      user_id: currentUser.id,
      committee_id: viewAs.committeeId,
      position_title: `View as ${viewAs.profile}`,
      profile: viewAs.profile,
    };
  }, [viewAs, realAssignment, activeTerm.id, currentUser.id]);

  const currentProfile: PermissionProfile | 'STEWARD' | 'NO_ACCESS' = viewAs
    ? viewAs.profile
    : currentUser.is_steward
    ? 'STEWARD'
    : realAssignment?.profile ?? 'NO_ACCESS';

  const markNotificationRead = async (id: string) => {
    if (isReadOnly) return;
    const supabase = createClient();
    if (!supabase) return;
    await supabase.from('notifications').update({ is_read: true }).eq('id', id);
    await refresh();
  };

  const markAllNotificationsRead = async () => {
    if (isReadOnly) return;
    const supabase = createClient();
    if (!supabase || !currentUser.id) return;
    await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('user_id', currentUser.id)
      .eq('is_read', false);
    await refresh();
  };

  const addObjective = async (title: string, description: string) => {
    const supabase = createClient();
    if (!supabase || isReadOnly) return { ok: false, error: 'Active term is frozen or read-only.' };
    const { error } = await supabase.from('term_objectives').insert({
      academic_term_id: activeTerm.id,
      title: title.trim(),
      description: description.trim(),
    });
    if (error) return { ok: false, error: error.message };
    await refresh();
    return { ok: true };
  };

  const addDeliverable = async (
    objectiveId: string,
    committeeId: string,
    title: string,
    description: string
  ) => {
    const supabase = createClient();
    if (!supabase || isReadOnly) return { ok: false, error: 'Active term is frozen or read-only.' };
    const { error } = await supabase.from('deliverables').insert({
      objective_id: objectiveId,
      committee_id: committeeId,
      title: title.trim(),
      description: description.trim(),
      status: 'DRAFT',
    });
    if (error) return { ok: false, error: error.message };
    await refresh();
    return { ok: true };
  };

  const cancelDeliverable = async (deliverableId: string) => {
    const supabase = createClient();
    if (!supabase || isReadOnly) return { ok: false, error: 'Active term is frozen or read-only.' };
    const { error } = await supabase
      .from('deliverables')
      .update({ status: 'CANCELLED' })
      .eq('id', deliverableId);
    if (error) return { ok: false, error: error.message };
    await refresh();
    return { ok: true };
  };

  const addEvent = async (title: string, eventDate: string, location: string) => {
    const supabase = createClient();
    if (!supabase || isReadOnly) return { ok: false, error: 'Active term is frozen or read-only.' };
    const { error } = await supabase.from('events').insert({
      academic_term_id: activeTerm.id,
      title: title.trim(),
      event_date: new Date(eventDate).toISOString(),
      location: location.trim(),
      status: 'DRAFT',
    });
    if (error) return { ok: false, error: error.message };
    await refresh();
    return { ok: true };
  };

  const cancelEvent = async (eventId: string) => {
    const supabase = createClient();
    if (!supabase || isReadOnly) return { ok: false, error: 'Active term is frozen or read-only.' };
    const { error } = await supabase
      .from('events')
      .update({ status: 'CANCELLED' })
      .eq('id', eventId);
    if (error) return { ok: false, error: error.message };
    await refresh();
    return { ok: true };
  };

  const updateTaskStatus = async (taskId: string, status: TaskStatus, proofUrl?: string) => {
    const supabase = createClient();
    if (!supabase || isReadOnly) return { ok: false, error: 'Active term is frozen or read-only.' };
    const payload: Record<string, unknown> = { status };
    if (proofUrl !== undefined) payload.proof_attachment_url = proofUrl;
    const { error } = await supabase.from('tasks').update(payload).eq('id', taskId);
    if (error) return { ok: false, error: error.message };

    const task = tasks.find((t) => t.id === taskId);
    if (task?.assigned_to_user_id && status === 'VERIFIED') {
      await supabase.from('notifications').insert({
        user_id: task.assigned_to_user_id,
        title: 'Task Verified',
        body: `Your task "${task.title}" was verified.`,
        href: '/dashboard',
      });
    }
    await refresh();
    return { ok: true };
  };

  const addTask = async (task: Omit<Task, 'id' | 'verified_by_user_id' | 'verified_at'>) => {
    const supabase = createClient();
    if (!supabase || isReadOnly) return { ok: false, error: 'Active term is frozen or read-only.' };
    if (task.assigned_to_user_id) {
      const assignee = users.find((u) => u.id === task.assigned_to_user_id);
      if (assignee && (assignee.is_steward || (assignee.student_number ?? '').startsWith('TEST-'))) {
        return {
          ok: false,
          error: 'Tasks cannot be assigned to steward or test accounts.',
        };
      }
      const isEligible = roleAssignments.some(
        (ra) =>
          ra.academic_term_id === activeTerm.id &&
          ra.user_id === task.assigned_to_user_id &&
          (ra.committee_id === task.committee_id || ra.profile === 'EXEC_BOARD')
      );
      if (!isEligible) {
        return {
          ok: false,
          error: 'Assignee must be a member of this committee or EXEC_BOARD for the active term.',
        };
      }
    }
    const { error } = await supabase.from('tasks').insert(task);
    if (error) return { ok: false, error: error.message };
    if (task.assigned_to_user_id) {
      await supabase.from('notifications').insert({
        user_id: task.assigned_to_user_id,
        title: 'New Task Assigned',
        body: `You were assigned: "${task.title}"`,
        href: '/dashboard',
      });
    }
    await refresh();
    return { ok: true };
  };

  const addPaper: CscContextValue['addPaper'] = async ({ title, paper_type, google_doc_url }) => {
    const supabase = createClient();
    if (!supabase || isReadOnly) return { ok: false, error: 'Active term is frozen or read-only.' };
    const url = google_doc_url.trim();
    if (!/^https:\/\/(docs|drive)\.google\.com\//.test(url)) {
      return { ok: false, error: 'Paste a Google Docs or Drive link that starts with https://docs.google.com/ or https://drive.google.com/.' };
    }
    // Control number is assigned by the database trigger; the UI never sets it.
    const { error } = await supabase.from('running_papers').insert({
      academic_term_id: activeTerm.id,
      title: title.trim(),
      paper_type,
      google_doc_url: url,
      status: 'DRAFT',
      submitted_by_user_id: currentUser.id,
    });
    if (error) {
      console.error('addPaper failed:', error.message);
      return { ok: false, error: 'Could not save the paper. Check the fields and try again.' };
    }
    await refresh();
    return { ok: true };
  };

  const verifyDeliverable = async (deliverableId: string, finalArtifactUrl: string) => {
    const supabase = createClient();
    if (!supabase || isReadOnly || !finalArtifactUrl.trim()) {
      return { ok: false, error: 'Final artifact URL is required.' };
    }
    const { error } = await supabase
      .from('deliverables')
      .update({ status: 'VERIFIED', final_artifact_url: finalArtifactUrl.trim() })
      .eq('id', deliverableId);
    if (error) return { ok: false, error: error.message };
    await refresh();
    return { ok: true };
  };

  const addFinanceEntry: CscContextValue['addFinanceEntry'] = async (entry) => {
    const supabase = createClient();
    if (!supabase || isReadOnly) return;
    await supabase.from('finance_ledger').insert({
      ...entry,
      recorded_by_user_id: currentUser.id,
    });
    await refresh();
  };

  const advanceFinanceStatus = async (entryId: string, nextStatus: 'APPROVED' | 'SETTLED' | 'REJECTED') => {
    const supabase = createClient();
    if (!supabase || isReadOnly) return;
    await supabase.from('finance_ledger').update({ status: nextStatus }).eq('id', entryId);
    await refresh();
  };

  const lockMinute = async (minuteId: string) => {
    const supabase = createClient();
    if (!supabase || isReadOnly) return;
    await supabase.from('meeting_minutes').update({ status: 'LOCKED' }).eq('id', minuteId);
    await refresh();
  };

  const advancePaperStatus = async (
    paperId: string,
    nextStatus: RunningPaper['status'],
    remarks?: string
  ) => {
    const supabase = createClient();
    if (!supabase || isReadOnly) return;
    const payload: Record<string, unknown> = { status: nextStatus };
    if (remarks !== undefined) payload.revision_remarks = remarks;
    await supabase.from('running_papers').update(payload).eq('id', paperId);
    await refresh();
  };

  const scheduleEvent = async (eventId: string) => {
    const supabase = createClient();
    if (!supabase || isReadOnly) return { ok: false, error: 'Active term is frozen/read-only.' };
    const { error } = await supabase.from('events').update({ status: 'SCHEDULED' }).eq('id', eventId);
    if (error) return { ok: false, error: error.message };
    await refresh();
    return { ok: true };
  };

  const checkoutAsset = async (
    assetId: string,
    borrowerUserId: string,
    eventId: string | null,
    expectedReturnAt: string,
    conditionOut: string
  ) => {
    const supabase = createClient();
    if (!supabase || isReadOnly) return;
    await supabase.from('asset_custody_logs').insert({
      asset_id: assetId,
      borrower_user_id: borrowerUserId,
      event_id: eventId,
      expected_return_at: expectedReturnAt,
      condition_out: conditionOut,
      verified_by_user_id: currentUser.id,
    });
    await supabase.from('org_assets').update({ current_status: 'CHECKED_OUT' }).eq('id', assetId);
    await refresh();
  };

  const returnAsset = async (custodyId: string, conditionIn: string) => {
    const supabase = createClient();
    if (!supabase || isReadOnly) return;
    const log = custodyLogs.find((c) => c.id === custodyId);
    await supabase
      .from('asset_custody_logs')
      .update({ returned_at: new Date().toISOString(), condition_in: conditionIn })
      .eq('id', custodyId);
    if (log) {
      await supabase.from('org_assets').update({ current_status: 'AVAILABLE' }).eq('id', log.asset_id);
    }
    await refresh();
  };

  const freezeActiveTerm = async () => {
    if (isViewingAs) {
      return { ok: false, blockers: ['Read-only while viewing as another role. Exit View as to make changes.'] };
    }
    const supabase = createClient();
    if (!supabase) return { ok: false, blockers: ['Supabase client not configured.'] };
    const { error } = await supabase.rpc('freeze_term', { p_term_id: activeTerm.id });
    if (error) return { ok: false, blockers: [error.message] };
    await refresh();
    return { ok: true, blockers: [] };
  };

  const addCalendarEntry: CscContextValue['addCalendarEntry'] = async (input) => {
    if (isViewingAs) return { ok: false, error: 'Read-only while viewing as another role.' };
    const supabase = createClient();
    if (!supabase || isReadOnly) return { ok: false, error: 'Active term is frozen or read-only.' };
    const isShared = input.entry_type === 'school_event' || input.entry_type === 'holiday';
    const { error } = await supabase.from('calendar_entries').insert({
      academic_term_id: activeTerm.id,
      entry_type: input.entry_type,
      title: input.title.trim(),
      notes: input.notes?.trim() || null,
      start_date: input.start_date,
      end_date: input.end_date || null,
      owner_user_id: isShared ? null : currentUser.id,
      is_hidden: false,
    });
    if (error) return { ok: false, error: error.message };
    await refresh();
    return { ok: true };
  };

  const deleteCalendarEntry = async (id: string) => {
    if (isViewingAs) return { ok: false, error: 'Read-only while viewing as another role.' };
    const supabase = createClient();
    if (!supabase || isReadOnly) return { ok: false, error: 'Active term is frozen or read-only.' };
    const { error } = await supabase.from('calendar_entries').delete().eq('id', id);
    if (error) return { ok: false, error: error.message };
    await refresh();
    return { ok: true };
  };

  const saveMyBirthday: CscContextValue['saveMyBirthday'] = async (input) => {
    if (isViewingAs) return { ok: false, error: 'Read-only while viewing as another role.' };
    const supabase = createClient();
    if (!supabase || !currentUser.id) {
      return { ok: false, error: 'Sign in required.' };
    }
    const { error } = await supabase.from('user_birthdays').upsert({
      user_id: currentUser.id,
      birth_month: input.birth_month,
      birth_day: input.birth_day,
      is_hidden: input.is_hidden,
      updated_at: new Date().toISOString(),
    });
    if (error) return { ok: false, error: error.message };
    await refresh();
    return { ok: true };
  };

  const deleteMyBirthday = async () => {
    if (isViewingAs) return { ok: false, error: 'Read-only while viewing as another role.' };
    const supabase = createClient();
    if (!supabase || !currentUser.id) {
      return { ok: false, error: 'Sign in required.' };
    }
    const { error } = await supabase.from('user_birthdays').delete().eq('user_id', currentUser.id);
    if (error) return { ok: false, error: error.message };
    await refresh();
    return { ok: true };
  };

  return (
    <CscContext.Provider
      value={{
        loading,
        refresh,
        terms,
        activeTerm,
        setActiveTermId,
        isReadOnly,
        users,
        currentUser,
        currentAssignment,
        currentProfile,
        canViewAs,
        viewAs,
        setViewAs,
        exitViewAs,
        workspaceErrors,
        committees,
        roleAssignments,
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
        notifications,
        wikiPages,
        calendarEntries,
        userBirthdays,
        addCalendarEntry,
        deleteCalendarEntry,
        saveMyBirthday,
        deleteMyBirthday,
        markNotificationRead,
        markAllNotificationsRead,
        addObjective,
        addDeliverable,
        cancelDeliverable,
        addEvent,
        cancelEvent,
        updateTaskStatus,
        addTask,
        addPaper,
        privacyAcknowledged,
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
