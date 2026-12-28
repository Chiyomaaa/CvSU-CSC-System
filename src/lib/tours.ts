import { PermissionProfile } from '@/lib/types';

export type TourId =
  | 'welcome'
  | 'board'
  | 'team-workload'
  | 'timeline'
  | 'events'
  | 'roster'
  | 'finance'
  | 'property'
  | 'attendance'
  | 'minutes'
  | 'papers'
  | 'bulletins'
  | 'grievances'
  | 'partners'
  | 'wiki'
  | 'audit'
  | 'admin-terms'
  | 'admin-officers'
  | 'admin-login-failures';

export interface TourStepConfig {
  selector: string;
  title: string;
  description: string;
  requiredRole?: (PermissionProfile | 'STEWARD')[];
  mobileOpenSidebar?: boolean;
}

export interface TourConfig {
  id: TourId;
  steps: TourStepConfig[];
}

export const TOURS: Record<TourId, TourConfig> = {
  welcome: {
    id: 'welcome',
    steps: [
      {
        selector: '[data-tour="sidebar-main"]',
        title: 'Main Navigation',
        description: 'Jump between your dashboard, timeline, team workload, events, and member roster.',
        mobileOpenSidebar: true,
      },
      {
        selector: '[data-tour="sidebar-committees"]',
        title: 'Committees',
        description: 'Expand Committees to open any committee board and track its tasks.',
        mobileOpenSidebar: true,
      },
      {
        selector: '[data-tour="search"]',
        title: 'Quick Search (Ctrl K)',
        description: 'Press Ctrl K or click here to search tasks, running papers, wiki pages, and committees.',
      },
      {
        selector: '[data-tour="notifications"]',
        title: 'Notifications',
        description: 'Check here for task assignments, verifications, and system alerts.',
      },
      {
        selector: '[data-tour="theme-toggle"]',
        title: 'Light & Dark Mode',
        description: 'Switch between light and dark themes anytime.',
      },
      {
        selector: '[data-tour="profile-menu"]',
        title: 'Profile Menu',
        description: 'Switch academic terms, open your account, view Help, or replay this tutorial.',
      },
    ],
  },
  board: {
    id: 'board',
    steps: [
      {
        selector: '[data-tour="add-task-form"]',
        title: 'Add a Task',
        description: 'Create a task linked to a deliverable, assign it to a committee member or Exec Board, and set a due date.',
      },
      {
        selector: '[data-tour="board-switcher"]',
        title: 'Board or List View',
        description: 'Toggle between the Kanban board and a compact list of all active tasks.',
      },
      {
        selector: '[data-tour="board-columns"]',
        title: 'Task Progress Columns',
        description: 'Move tasks from Backlog to In Progress, submit a Drive/Docs proof for Review, then have a Lead or Exec verify it.',
      },
    ],
  },
  'team-workload': {
    id: 'team-workload',
    steps: [
      {
        selector: '[data-tour="team-summary"]',
        title: 'Capacity Overview',
        description: 'See open tasks, officer count, overdue items, and verified tasks at a glance.',
      },
      {
        selector: '[data-tour="team-filters"]',
        title: 'Committee Filters',
        description: 'Filter workload by a specific committee or view all committees together.',
      },
      {
        selector: '[data-tour="team-rows"]',
        title: 'Officer Workload',
        description: 'Expand any committee to inspect each member\'s task breakdown, capacity status, and overdue count.',
      },
    ],
  },
  timeline: {
    id: 'timeline',
    steps: [
      {
        selector: 'main h1',
        title: 'Term Timeline',
        description: 'Track objectives, deliverables, org events, exams, presentations, and holidays across the active academic term.',
      },
      {
        selector: 'main',
        title: 'Gantt Schedule',
        description: 'Use the filter pills above to narrow items. Hover any bar to inspect its dates and status; on phones, swipe horizontally to scroll months.',
      },
    ],
  },
  events: {
    id: 'events',
    steps: [
      {
        selector: 'main h1',
        title: 'Events & Workspaces',
        description: 'Create and manage org events. Events stay in DRAFT until an Activity Proposal is approved.',
      },
      {
        selector: 'main',
        title: 'Event Actions',
        description: 'Open an event to launch its QR check-in page, track attendance, or review event details.',
      },
    ],
  },
  roster: {
    id: 'roster',
    steps: [
      {
        selector: 'main h1',
        title: 'Member Roster & Standing',
        description: 'View active-term officers, student numbers, committee assignments, and event attendance standing.',
      },
      {
        selector: 'main',
        title: 'Search & Filter',
        description: 'Search by name, student number, or committee. Members marked Unconfirmed need to confirm their student number before QR check-in.',
      },
    ],
  },
  finance: {
    id: 'finance',
    steps: [
      {
        selector: 'main h1',
        title: 'Finance Ledger',
        description: 'Record and review organization income, expenses, and fund balances for the active term.',
      },
      {
        selector: 'main',
        title: 'Search & Audit Trail',
        description: 'Filter entries using the search box. All changes are logged for governance review.',
      },
    ],
  },
  property: {
    id: 'property',
    steps: [
      {
        selector: 'main h1',
        title: 'Property & Assets',
        description: 'Track organization equipment, inventory status, and assigned custodians.',
      },
      {
        selector: 'main',
        title: 'Asset Records',
        description: 'Use search to find items quickly and update status whenever equipment is borrowed or returned.',
      },
    ],
  },
  attendance: {
    id: 'attendance',
    steps: [
      {
        selector: 'main h1',
        title: 'Attendance Records',
        description: 'Review event-level attendance and link Excuse Letters by control number.',
      },
      {
        selector: 'main',
        title: 'QR Check-In & Manual Entry',
        description: 'Open QR Check-In for live scanning or record attendance manually. Dashes in student numbers are handled automatically.',
      },
    ],
  },
  minutes: {
    id: 'minutes',
    steps: [
      {
        selector: 'main h1',
        title: 'Minutes & Motions',
        description: 'Store meeting minutes, decisions, and formal motions for the active term.',
      },
    ],
  },
  papers: {
    id: 'papers',
    steps: [
      {
        selector: 'main h1',
        title: 'Running Papers',
        description: 'Track proposals, excuse letters, and official correspondence by control number and approval status.',
      },
    ],
  },
  bulletins: {
    id: 'bulletins',
    steps: [
      {
        selector: 'main h1',
        title: 'Bulletins',
        description: 'Read and post official announcements for all officers and members.',
      },
    ],
  },
  grievances: {
    id: 'grievances',
    steps: [
      {
        selector: 'main h1',
        title: 'Grievances',
        description: 'Log and monitor member concerns and resolution status confidentially.',
      },
    ],
  },
  partners: {
    id: 'partners',
    steps: [
      {
        selector: 'main h1',
        title: 'Partners',
        description: 'Manage external partners, sponsors, and contact records for events and collaborations.',
      },
    ],
  },
  wiki: {
    id: 'wiki',
    steps: [
      {
        selector: 'main h1',
        title: 'Org Notes & Wiki',
        description: 'Document SOPs, guides, and institutional knowledge so future terms can pick up seamlessly.',
      },
    ],
  },
  audit: {
    id: 'audit',
    steps: [
      {
        selector: 'main h1',
        title: 'Immutable Audit Log',
        description: 'Inspect read-only system activity logs for accountability and security review.',
      },
    ],
  },
  'admin-terms': {
    id: 'admin-terms',
    steps: [
      {
        selector: 'main h1',
        title: 'Term Administration',
        description: 'Create, activate, or freeze academic terms. Frozen terms switch the workspace into read-only mode.',
      },
    ],
  },
  'admin-officers': {
    id: 'admin-officers',
    steps: [
      {
        selector: 'main h1',
        title: 'Add Officer',
        description: 'Onboard new officers and assign their role and committee for the active term.',
      },
    ],
  },
  'admin-login-failures': {
    id: 'admin-login-failures',
    steps: [
      {
        selector: 'main h1',
        title: 'Login Diagnostics',
        description: 'Monitor failed sign-in attempts and troubleshoot account access issues.',
      },
    ],
  },
};

export function getTourIdForPath(pathname: string): TourId | null {
  if (pathname === '/dashboard' || pathname === '/') return 'welcome';
  if (pathname.startsWith('/committees/')) return 'board';
  if (pathname.startsWith('/team')) return 'team-workload';
  if (pathname.startsWith('/timeline')) return 'timeline';
  if (pathname.startsWith('/events')) return 'events';
  if (pathname.startsWith('/roster')) return 'roster';
  if (pathname.startsWith('/finance')) return 'finance';
  if (pathname.startsWith('/property')) return 'property';
  if (pathname.startsWith('/secretariat/attendance')) return 'attendance';
  if (pathname.startsWith('/secretariat/minutes')) return 'minutes';
  if (pathname.startsWith('/secretariat/papers')) return 'papers';
  if (pathname.startsWith('/bulletins')) return 'bulletins';
  if (pathname.startsWith('/grievances')) return 'grievances';
  if (pathname.startsWith('/partners')) return 'partners';
  if (pathname.startsWith('/wiki')) return 'wiki';
  if (pathname.startsWith('/audit')) return 'audit';
  if (pathname.startsWith('/admin/terms')) return 'admin-terms';
  if (pathname.startsWith('/admin/officers')) return 'admin-officers';
  if (pathname.startsWith('/admin/login-failures')) return 'admin-login-failures';
  return null;
}
