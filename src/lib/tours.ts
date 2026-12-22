import { PermissionProfile } from '@/lib/types';

export type TourId = 'welcome' | 'board' | 'team-workload';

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
};

export function getTourIdForPath(pathname: string): TourId | null {
  if (pathname === '/dashboard' || pathname === '/') return 'welcome';
  if (pathname.startsWith('/committees/')) return 'board';
  if (pathname.startsWith('/team')) return 'team-workload';
  return null;
}
