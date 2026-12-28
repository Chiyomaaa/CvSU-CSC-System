import { createClient } from '@/lib/supabase/client';
import { NOTICE_VERSION } from '@/lib/privacy';
import {
  AcademicTerm,
  AssetCustodyLog,
  AuditLogEntry,
  CalendarEntry,
  Committee,
  Deliverable,
  EventAttendance,
  FinanceLedgerEntry,
  MeetingMinute,
  NotificationItem,
  OrgAsset,
  OrgEvent,
  RunningPaper,
  Task,
  TermObjective,
  TermRoleAssignment,
  User,
  UserBirthday,
} from '@/lib/types';

export interface WorkspaceData {
  terms: AcademicTerm[];
  users: User[];
  currentUser: User | null;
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
  privacyAcknowledged: boolean | null;
  errors: string[];
}

export const EMPTY_WORKSPACE_DATA: WorkspaceData = {
  terms: [],
  users: [],
  currentUser: null,
  committees: [],
  roleAssignments: [],
  objectives: [],
  deliverables: [],
  tasks: [],
  events: [],
  runningPapers: [],
  meetingMinutes: [],
  attendance: [],
  financeLedger: [],
  orgAssets: [],
  custodyLogs: [],
  auditLogs: [],
  notifications: [],
  wikiPages: [],
  calendarEntries: [],
  userBirthdays: [],
  privacyAcknowledged: null,
  errors: [],
};

export async function fetchWorkspaceData(): Promise<WorkspaceData> {
  const supabase = createClient();
  if (!supabase) {
    const msg = 'Supabase client is not configured.';
    console.error('[fetchWorkspaceData]', msg);
    return { ...EMPTY_WORKSPACE_DATA, errors: [msg] };
  }

  const errors: string[] = [];
  const recordError = (label: string, error: { message: string; code?: string } | null | undefined) => {
    if (!error) return;
    const detail = error.code ? `${label} (${error.code}): ${error.message}` : `${label}: ${error.message}`;
    console.error('[fetchWorkspaceData]', detail);
    errors.push(detail);
  };

  const {
    data: { user: authUser },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError && authError.name !== 'AuthSessionMissingError') {
    recordError('auth.getUser', authError);
  }
  if (!authUser) {
    return { ...EMPTY_WORKSPACE_DATA, errors };
  }

  const [
    termsRes,
    usersRes,
    committeesRes,
    rolesRes,
    objectivesRes,
    deliverablesRes,
    tasksRes,
    eventsRes,
    papersRes,
    minutesRes,
    attendanceRes,
    financeRes,
    assetsRes,
    custodyRes,
    auditRes,
    notifRes,
    wikiRes,
    calendarRes,
    birthdaysRes,
  ] = await Promise.all([
    supabase.from('academic_terms').select('*').order('start_date', { ascending: false }),
    supabase.from('users').select('*').eq('is_active', true),
    supabase.from('committees').select('*').order('name'),
    supabase.from('term_role_assignments').select('*'),
    supabase.from('term_objectives').select('*'),
    supabase.from('deliverables').select('*'),
    supabase.from('tasks').select('*').order('created_at', { ascending: false }),
    supabase.from('events').select('*').order('event_date'),
    supabase.from('running_papers').select('*').order('created_at', { ascending: false }),
    supabase.from('meeting_minutes').select('*').order('meeting_date', { ascending: false }),
    supabase.from('event_attendance').select('*'),
    supabase.from('finance_ledger').select('*').order('created_at', { ascending: false }),
    supabase.from('org_assets').select('*').order('asset_tag'),
    supabase.from('asset_custody_logs').select('*').order('checked_out_at', { ascending: false }),
    supabase.from('immutable_audit_log').select('*').order('id', { ascending: false }).limit(100),
    supabase.from('notifications').select('*').order('created_at', { ascending: false }).limit(30),
    supabase.from('wiki_pages').select('id, slug, title').order('title'),
    supabase.from('calendar_entries').select('*').order('start_date'),
    supabase.from('user_birthdays').select('*'),
  ]);

  recordError('academic_terms', termsRes.error);
  recordError('users', usersRes.error);
  recordError('committees', committeesRes.error);
  recordError('term_role_assignments', rolesRes.error);
  recordError('term_objectives', objectivesRes.error);
  recordError('deliverables', deliverablesRes.error);
  recordError('tasks', tasksRes.error);
  recordError('events', eventsRes.error);
  recordError('running_papers', papersRes.error);
  recordError('meeting_minutes', minutesRes.error);
  recordError('event_attendance', attendanceRes.error);
  recordError('finance_ledger', financeRes.error);
  recordError('org_assets', assetsRes.error);
  recordError('asset_custody_logs', custodyRes.error);
  recordError('immutable_audit_log', auditRes.error);
  recordError('notifications', notifRes.error);
  recordError('wiki_pages', wikiRes.error);
  recordError('calendar_entries', calendarRes.error);
  recordError('user_birthdays', birthdaysRes.error);

  const users = (usersRes.data ?? []) as User[];
  const currentUser = authUser
    ? users.find((u) => (u as User & { supabase_auth_id?: string }).supabase_auth_id === authUser.id) ?? null
    : null;

  if (authUser && !usersRes.error && !currentUser) {
    const detail = `No active public.users row matches auth user ${authUser.id}.`;
    console.error('[fetchWorkspaceData]', detail);
    errors.push(detail);
  }

  // RLS limits this to the signed-in user's own rows.
  let privacyAcknowledged: boolean | null = null;
  if (authUser) {
    const ackRes = await supabase
      .from('privacy_acknowledgements')
      .select('id')
      .eq('notice_version', NOTICE_VERSION)
      .limit(1);
    recordError('privacy_acknowledgements', ackRes.error);
    privacyAcknowledged = !ackRes.error && (ackRes.data?.length ?? 0) > 0;
  }

  return {
    terms: (termsRes.data ?? []) as AcademicTerm[],
    users,
    currentUser,
    committees: (committeesRes.data ?? []) as Committee[],
    roleAssignments: (rolesRes.data ?? []) as TermRoleAssignment[],
    objectives: (objectivesRes.data ?? []) as TermObjective[],
    deliverables: (deliverablesRes.data ?? []) as Deliverable[],
    tasks: (tasksRes.data ?? []) as Task[],
    events: (eventsRes.data ?? []) as OrgEvent[],
    runningPapers: (papersRes.data ?? []) as RunningPaper[],
    meetingMinutes: (minutesRes.data ?? []) as MeetingMinute[],
    attendance: (attendanceRes.data ?? []) as EventAttendance[],
    financeLedger: (financeRes.data ?? []) as FinanceLedgerEntry[],
    orgAssets: (assetsRes.data ?? []) as OrgAsset[],
    custodyLogs: (custodyRes.data ?? []) as AssetCustodyLog[],
    auditLogs: (auditRes.data ?? []) as AuditLogEntry[],
    notifications: (notifRes.data ?? []) as NotificationItem[],
    wikiPages: (wikiRes.data ?? []) as { id: string; slug: string; title: string }[],
    calendarEntries: (calendarRes.data ?? []) as CalendarEntry[],
    userBirthdays: (birthdaysRes.data ?? []) as UserBirthday[],
    privacyAcknowledged,
    errors,
  };
}
