export type PermissionProfile =
  | 'EXEC_BOARD'
  | 'COMMITTEE_LEAD'
  | 'CREATIVE_STAFF'
  | 'SECRETARIAT'
  | 'FINANCE_STAFF'
  | 'AFFAIRS_STAFF';

export type PositionType =
  | 'PRESIDENT'
  | 'VP_INTERNAL'
  | 'VP_EXTERNAL'
  | 'SECRETARY'
  | 'TREASURER'
  | 'AUDITOR'
  | 'PUBLIC_RELATIONS_OFFICER'
  | 'EVENT_COORDINATOR'
  | 'EVENT_DESIGNER'
  | 'PHOTOGRAPHER'
  | 'VIDEOGRAPHER'
  | 'SOCIAL_MEDIA_MANAGER'
  | 'SCA_MANAGER'
  | 'LAYOUT_ARTIST'
  | 'CAPTION_WRITER'
  | 'SECRETARIAT_OFFICER'
  | 'FINANCE_STAFF'
  | 'SPONSORSHIP_OFFICER'
  | 'MEMBERSHIP_OFFICER'
  | 'PROPERTY_MANAGER'
  | 'INTERNAL_AFFAIRS_OFFICER'
  | 'EXTERNAL_AFFAIRS_OFFICER'
  | 'FACULTY_ADVISER'
  | 'SYSTEM_ADMIN';

export type DeliverableStatus = 'DRAFT' | 'IN_PROGRESS' | 'FOR_VERIFICATION' | 'VERIFIED' | 'CANCELLED';

export interface NotificationItem {
  id: string;
  user_id: string;
  title: string;
  body: string;
  href: string | null;
  is_read: boolean;
  created_at: string;
}
export type TaskStatus = 'TODO' | 'IN_PROGRESS' | 'FOR_REVIEW' | 'VERIFIED' | 'CANCELLED';
export type MeetingType = 'REGULAR' | 'SPECIAL' | 'EXECOM' | 'GENERAL_ASSEMBLY';
export type MinuteStatus = 'DRAFT' | 'LOCKED';
export type PaperType = 'ACTIVITY_PROPOSAL' | 'EXCUSE_LETTER' | 'RESOLUTION' | 'ACCOMPLISHMENT_REPORT';
export type PaperStatus = 'DRAFT' | 'FOR_SEC_REVIEW' | 'FOR_EXEC_SIGN' | 'APPROVED' | 'NEEDS_REVISION';
export type EventStatus = 'DRAFT' | 'SCHEDULED' | 'CONCLUDED' | 'CANCELLED';
export type AttendanceStatus = 'PRESENT' | 'LATE' | 'EXCUSED' | 'UNEXCUSED';
export type TransactionType = 'MEMBERSHIP_DUE' | 'SPONSORSHIP' | 'DISBURSEMENT_EXPENSE';
export type TransactionStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'SETTLED';
export type AssetStatus = 'AVAILABLE' | 'CHECKED_OUT' | 'NEEDS_REPAIR' | 'LOST';

export interface AcademicTerm {
  id: string;
  name: string;
  short_code: string;
  start_date: string;
  end_date: string;
  is_active: boolean;
  is_frozen: boolean;
}

export interface User {
  id: string;
  student_number: string | null;
  student_number_confirmed_at?: string | null;
  first_name: string;
  last_name: string;
  email: string;
  is_steward: boolean;
}

export interface Committee {
  id: string;
  name: string;
  slug: string;
  description: string;
}

export interface TermRoleAssignment {
  id: string;
  academic_term_id: string;
  user_id: string;
  committee_id: string | null;
  position_title: string;
  profile: PermissionProfile;
}

export interface TermObjective {
  id: string;
  academic_term_id: string;
  title: string;
  description: string;
}

export interface Deliverable {
  id: string;
  objective_id: string;
  committee_id: string;
  title: string;
  description: string;
  final_artifact_url: string | null;
  status: DeliverableStatus;
  verified_by_user_id: string | null;
  verified_at: string | null;
}

export interface Task {
  id: string;
  deliverable_id: string;
  committee_id: string;
  title: string;
  description: string;
  assigned_to_user_id: string | null;
  proof_attachment_url: string | null;
  status: TaskStatus;
  verified_by_user_id: string | null;
  verified_at: string | null;
  due_date: string | null;
}

export interface MeetingMinute {
  id: string;
  academic_term_id: string;
  meeting_type: MeetingType;
  session_title: string;
  meeting_date: string;
  location: string;
  quorum_achieved: boolean;
  content_notes: string;
  status: MinuteStatus;
  locked_by_user_id: string | null;
  locked_at: string | null;
}

export interface RunningPaper {
  id: string;
  academic_term_id: string;
  control_number: string;
  paper_type: PaperType;
  title: string;
  google_doc_url: string;
  signed_pdf_url: string | null;
  status: PaperStatus;
  revision_remarks: string | null;
  submitted_by_user_id: string;
  event_id: string | null;
  created_at: string;
}

export interface OrgEvent {
  id: string;
  academic_term_id: string;
  title: string;
  event_date: string;
  location: string;
  status: EventStatus;
}

export interface EventAttendance {
  id: string;
  event_id: string;
  student_number: string;
  user_id: string | null;
  status: AttendanceStatus;
  linked_excuse_paper_id: string | null;
  check_in_time: string | null;
}

export interface FinanceLedgerEntry {
  id: string;
  academic_term_id: string;
  transaction_type: TransactionType;
  description: string;
  amount: number;
  receipt_url: string | null;
  status: TransactionStatus;
  semester: 1 | 2 | null;
  student_number: string | null;
  recorded_by_user_id: string;
  approved_by_user_id: string | null;
  audited_by_user_id: string | null;
  created_at: string;
}

export interface OrgAsset {
  id: string;
  asset_tag: string;
  name: string;
  category: string;
  current_status: AssetStatus;
}

export interface AssetCustodyLog {
  id: string;
  asset_id: string;
  borrower_user_id: string;
  event_id: string | null;
  checked_out_at: string;
  expected_return_at: string;
  returned_at: string | null;
  condition_out: string;
  condition_in: string | null;
  verified_by_user_id: string | null;
}

export interface AuditLogEntry {
  id: number;
  table_name: string;
  record_id: string;
  action: 'INSERT' | 'UPDATE';
  performed_by_auth_id: string | null;
  old_state: Record<string, unknown> | null;
  new_state: Record<string, unknown> | null;
  timestamp: string;
}

export type CalendarEntryType = 'school_event' | 'holiday' | 'exam' | 'presentation';

export interface CalendarEntry {
  id: string;
  academic_term_id: string;
  entry_type: CalendarEntryType;
  title: string;
  notes: string | null;
  start_date: string;
  end_date: string | null;
  owner_user_id: string | null;
  is_hidden: boolean;
  created_at: string;
}

export interface UserBirthday {
  user_id: string;
  birth_month: number;
  birth_day: number;
  is_hidden: boolean;
  updated_at?: string;
}
