'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { createClient } from '@/lib/supabase/client';
import {
  Bell,
  BookOpen,
  Calendar,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  DollarSign,
  FileText,
  GanttChart,
  HelpCircle,
  History,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  Package,
  PlayCircle,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  User,
  Users,
  X,
} from 'lucide-react';
import { useCsc } from './csc-provider';
import { IdleTimeout } from './idle-timeout';
import { ThemeToggle } from './theme-toggle';
import { CommandSearch } from './command-search';
import { useTour } from './tour-provider';
import { COMMITTEE_SCOPED_PROFILES, VIEW_AS_PROFILES, type ViewAsProfile } from '@/lib/view-as';

type NavGroupKey = 'committees' | 'governance' | 'admin';

function getActiveGroupForPath(pathname: string): NavGroupKey | null {
  if (pathname.startsWith('/committees/')) return 'committees';
  if (
    pathname.startsWith('/finance') ||
    pathname.startsWith('/property') ||
    pathname.startsWith('/secretariat/') ||
    pathname.startsWith('/bulletins') ||
    pathname.startsWith('/grievances') ||
    pathname.startsWith('/partners') ||
    pathname.startsWith('/audit') ||
    pathname.startsWith('/wiki')
  ) {
    return 'governance';
  }
  if (pathname.startsWith('/admin/')) return 'admin';
  return null;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const shouldReduceMotion = useReducedMotion();
  const {
    terms,
    activeTerm,
    setActiveTermId,
    isReadOnly,
    currentUser,
    currentAssignment,
    currentProfile,
    canViewAs,
    viewAs,
    setViewAs,
    exitViewAs,
    workspaceErrors,
    committees,
    tasks,
    runningPapers,
    wikiPages,
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
    privacyAcknowledged,
  } = useCsc();

  const [commandOpen, setCommandOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [openGroups, setOpenGroups] = useState<Partial<Record<NavGroupKey, boolean>>>({});
  const [viewAsRole, setViewAsRole] = useState<ViewAsProfile>('CREATIVE_STAFF');
  const [viewAsCommitteeId, setViewAsCommitteeId] = useState<string>('');
  const [viewAsError, setViewAsError] = useState<string | null>(null);
  const { replayCurrentTour } = useTour();
  const activeGroup = getActiveGroupForPath(pathname);

  const isGroupOpen = (key: NavGroupKey) => openGroups[key] ?? activeGroup === key;
  const toggleGroup = (key: NavGroupKey) => {
    setOpenGroups((prev) => ({
      ...prev,
      [key]: !(prev[key] ?? activeGroup === key),
    }));
  };

  const notifRef = useRef<HTMLDivElement>(null);
  const accountRef = useRef<HTMLDivElement>(null);

  // Members must acknowledge the Data Privacy Notice before using the system (UI item 16).
  useEffect(() => {
    const exempt =
      pathname === '/admin' ||
      ['/privacy', '/help', '/checkin', '/account'].some((p) => pathname.startsWith(p));
    if (privacyAcknowledged === false && !exempt) router.replace('/privacy');
  }, [privacyAcknowledged, pathname, router]);

  // Escape closes mobile drawer and popovers.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileNavOpen(false);
        setNotifOpen(false);
        setAccountOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Allow onboarding tour to open/close the mobile sidebar drawer.
  useEffect(() => {
    const onTourMobileNav = (e: Event) => {
      const open = Boolean((e as CustomEvent<{ open?: boolean }>).detail?.open);
      setMobileNavOpen(open);
    };
    window.addEventListener('csc:tour-mobile-nav', onTourMobileNav);
    return () => window.removeEventListener('csc:tour-mobile-nav', onTourMobileNav);
  }, []);

  // Close popovers on outside click.
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
      if (accountRef.current && !accountRef.current.contains(e.target as Node)) {
        setAccountOpen(false);
      }
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  if (
    pathname === '/admin' ||
    pathname === '/admin/login' ||
    pathname.startsWith('/forgot-password') ||
    pathname.startsWith('/reset-password') ||
    pathname.startsWith('/account/change-password') ||
    pathname.startsWith('/account/confirm-student-number')
  ) {
    return <>{children}</>;
  }

  const handleSignOut = async () => {
    const supabase = createClient();
    if (supabase) await supabase.auth.signOut();
    router.push('/admin/login');
    router.refresh();
  };
  const signedIn = privacyAcknowledged !== null;

  const canViewFinance =
    currentProfile === 'EXEC_BOARD' ||
    currentProfile === 'FINANCE_STAFF' ||
    currentProfile === 'STEWARD';
  const canViewAudit = currentProfile === 'EXEC_BOARD' || currentProfile === 'STEWARD';
  const canViewSecretariat =
    currentProfile === 'EXEC_BOARD' ||
    currentProfile === 'SECRETARIAT' ||
    currentProfile === 'STEWARD';
  const canViewGrievances =
    currentProfile === 'EXEC_BOARD' ||
    currentProfile === 'AFFAIRS_STAFF' ||
    currentProfile === 'STEWARD';
  const visibleCommittees =
    canViewAudit
      ? committees
      : currentAssignment?.committee_id
        ? committees.filter((c) => c.id === currentAssignment.committee_id)
        : [];

const navLinkClass = (href: string) => {
    const active = pathname === href || pathname.startsWith(href + '/');
    return `flex min-h-[44px] items-center gap-2.5 rounded-[2px] border px-3 py-2 text-sm transition-colors lg:min-h-0 ${
      active
        ? 'border-[var(--border-strong)] bg-[var(--surface-muted)]/80 font-medium text-[var(--foreground)]'
        : 'border-transparent text-[var(--muted)] hover:border-[var(--border-color)] hover:bg-[var(--surface-muted)]/40 hover:text-[var(--foreground)]'
    }`;
  };

  const unreadCount = notifications.filter((n) => !n.is_read).length;
  const userInitials =
    `${currentUser.first_name?.[0] ?? ''}${currentUser.last_name?.[0] ?? ''}`.toUpperCase() || 'U';
  const positionLabel =
    (currentAssignment as { position?: string } | undefined)?.position ??
    (currentProfile === 'NO_ACCESS' ? 'No access' : currentProfile);

  return (
    <div className="flex min-h-dvh bg-[var(--background)] text-[var(--foreground)]">
      <CommandSearch
        open={commandOpen}
        onOpenChange={setCommandOpen}
        tasks={tasks}
        runningPapers={runningPapers}
        wikiPages={wikiPages}
        committees={committees}
      />

      {signedIn && <IdleTimeout onTimeout={handleSignOut} />}

      {/* Mobile backdrop */}
      {mobileNavOpen && (
        <button
          type="button"
          aria-label="Close navigation"
          onClick={() => setMobileNavOpen(false)}
          className="fixed inset-0 z-30 bg-black/50 lg:hidden"
        />
      )}

      {/* Full-height Sticky Sidebar with teal/slate radial wash */}
      <aside
        id="app-sidebar"
        aria-label="Main navigation"
        onClick={(e) => {
          if ((e.target as HTMLElement).closest('a')) setMobileNavOpen(false);
        }}
        className={`shell-sidebar-surface border-r border-[var(--border-color)] print:hidden ${
          mobileNavOpen
            ? 'fixed inset-y-0 left-0 z-40 flex h-dvh w-72 max-w-[85vw] flex-col overflow-y-auto p-4 shadow-2xl'
            : 'hidden lg:sticky lg:top-0 lg:flex lg:h-dvh lg:w-60 lg:shrink-0 lg:flex-col lg:overflow-y-auto lg:p-4'
        }`}
      >
        {/* Brand mark over top glow */}
        <div className="mb-6 flex items-center justify-between px-2 pt-1">
          <Link
            href="/dashboard"
            className="flex items-center gap-2.5 font-mono text-base font-bold tracking-tight text-[var(--foreground)]"
          >
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-[2px] border border-[var(--border-strong)] bg-[var(--surface-muted)]/70 font-mono text-[10px] font-bold">
              CS
            </span>
            <span>Clique</span>
          </Link>
          <button
            type="button"
            aria-label="Close navigation"
            onClick={() => setMobileNavOpen(false)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-[2px] text-[var(--foreground)] hover:bg-[var(--surface-muted)] lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* ALWAYS VISIBLE */}
        <nav data-tour="sidebar-main" className="space-y-1">
          <Link href="/dashboard" className={navLinkClass('/dashboard')}>
            <LayoutDashboard className="h-4 w-4 shrink-0" /> Dashboard
          </Link>
          <Link href="/timeline" className={navLinkClass('/timeline')}>
            <GanttChart className="h-4 w-4 shrink-0" /> Timeline
          </Link>
          <Link href="/team" className={navLinkClass('/team')}>
            <Users className="h-4 w-4 shrink-0" /> Team Workload
          </Link>
          <Link href="/events" className={navLinkClass('/events')}>
            <Calendar className="h-4 w-4 shrink-0" /> Events
          </Link>
          <Link href="/roster" className={navLinkClass('/roster')}>
            <Users className="h-4 w-4 shrink-0" /> Member Roster
          </Link>
        </nav>

        {/* COMMITTEES (collapsible) */}
        <div
          data-tour="sidebar-committees"
          className="mt-5 border-t border-[var(--border-color)] pt-3"
        >
          <button
            type="button"
            onClick={() => toggleGroup('committees')}
            aria-expanded={isGroupOpen('committees')}
            className="flex w-full items-center justify-between rounded-[2px] px-3 py-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)] hover:bg-[var(--surface-muted)]/40 hover:text-[var(--foreground)]"
          >
            <span>Committees</span>
            {isGroupOpen('committees') ? (
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
          {isGroupOpen('committees') && (
            <nav className="mt-1 space-y-0.5">
              {committees.map((c) => (
                <Link
                  key={c.id}
                  href={`/committees/${c.slug}`}
                  className={navLinkClass(`/committees/${c.slug}`)}
                >
                  <CheckSquare className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{c.name}</span>
                </Link>
              ))}
            </nav>
          )}
        </div>

        {/* GOVERNANCE (collapsible) */}
        <div className="mt-4 border-t border-[var(--border-color)] pt-3">
          <button
            type="button"
            onClick={() => toggleGroup('governance')}
            aria-expanded={isGroupOpen('governance')}
            className="flex w-full items-center justify-between rounded-[2px] px-3 py-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)] hover:bg-[var(--surface-muted)]/40 hover:text-[var(--foreground)]"
          >
            <span>Governance</span>
            {isGroupOpen('governance') ? (
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
          {isGroupOpen('governance') && (
            <nav className="mt-1 space-y-0.5">
              {canViewFinance && (
                <>
                  <Link href="/finance" className={navLinkClass('/finance')}>
                    <DollarSign className="h-4 w-4 shrink-0" /> Finance Ledger
                  </Link>
                  <Link href="/property" className={navLinkClass('/property')}>
                    <Package className="h-4 w-4 shrink-0" /> Property & Assets
                  </Link>
                </>
              )}
              <Link href="/secretariat/minutes" className={navLinkClass('/secretariat/minutes')}>
                <ClipboardList className="h-4 w-4 shrink-0" /> Minutes & Motions
              </Link>
              <Link href="/secretariat/papers" className={navLinkClass('/secretariat/papers')}>
                <FileText className="h-4 w-4 shrink-0" /> Running Papers
              </Link>
              <Link
                href="/secretariat/attendance"
                className={navLinkClass('/secretariat/attendance')}
              >
                <Users className="h-4 w-4 shrink-0" /> Attendance Records
              </Link>
              <Link href="/bulletins" className={navLinkClass('/bulletins')}>
                <Bell className="h-4 w-4 shrink-0" /> Bulletins
              </Link>
              <Link href="/grievances" className={navLinkClass('/grievances')}>
                <ShieldAlert className="h-4 w-4 shrink-0" /> Grievances
              </Link>
              <Link href="/partners" className={navLinkClass('/partners')}>
                <Users className="h-4 w-4 shrink-0" /> Partners
              </Link>
              <Link href="/wiki" className={navLinkClass('/wiki')}>
                <BookOpen className="h-4 w-4 shrink-0" /> Org Notes & Wiki
              </Link>
              {canViewAudit && (
                <Link href="/audit" className={navLinkClass('/audit')}>
                  <History className="h-4 w-4 shrink-0" /> Immutable Audit Log
                </Link>
              )}
            </nav>
          )}
        </div>

        {/* ADMIN (collapsible) */}
        <div className="mt-4 border-t border-[var(--border-color)] pt-3">
          <button
            type="button"
            onClick={() => toggleGroup('admin')}
            aria-expanded={isGroupOpen('admin')}
            className="flex w-full items-center justify-between rounded-[2px] px-3 py-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)] hover:bg-[var(--surface-muted)]/40 hover:text-[var(--foreground)]"
          >
            <span>Admin</span>
            {isGroupOpen('admin') ? (
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
          {isGroupOpen('admin') && (
            <nav className="mt-1 space-y-0.5">
              <Link href="/admin/terms" className={navLinkClass('/admin/terms')}>
                <Settings className="h-4 w-4 shrink-0" /> Term Administration
              </Link>
              {canViewAudit && (
                <>
                  <Link href="/admin/officers" className={navLinkClass('/admin/officers')}>
                    <Users className="h-4 w-4 shrink-0" /> Add Officer
                  </Link>
                  <Link
                    href="/admin/login-failures"
                    className={navLinkClass('/admin/login-failures')}
                  >
                    <ShieldAlert className="h-4 w-4 shrink-0" /> Login Diagnostics
                  </Link>
                </>
              )}
            </nav>
          )}
        </div>

        {!canViewFinance && (
          <div className="mt-auto pt-4">
            <div className="rounded-[2px] border border-[var(--border-color)] bg-transparent p-3 font-mono text-[11px] text-[var(--muted)]">
              Finance &amp; Property modules are hidden for {currentProfile}.
            </div>
          </div>
        )}
      </aside>

      {/* Right pane: slim glass top strip + banners + main content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="glass-panel sticky top-0 z-20 flex h-14 items-center justify-between gap-2 border-b border-[var(--border-color)] px-4 sm:px-6 print:hidden">
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label={mobileNavOpen ? 'Close navigation' : 'Open navigation'}
              aria-expanded={mobileNavOpen}
              aria-controls="app-sidebar"
              onClick={() => setMobileNavOpen((prev) => !prev)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-[2px] border border-[var(--border-color)] text-[var(--foreground)] hover:bg-[var(--surface-muted)] lg:hidden"
            >
              {mobileNavOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>

            {isReadOnly && (
              <span className="hidden items-center gap-1 rounded-[2px] border border-amber-200 bg-amber-50 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-amber-800 sm:inline-flex">
                <Lock className="h-3 w-3" aria-hidden="true" />
                READ-ONLY
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              aria-label="Open global search"
              data-tour="search"
              className="inline-flex h-8 items-center gap-2 rounded-[2px] border border-[var(--border-color)] bg-[var(--surface-muted)]/60 px-2.5 font-mono text-xs text-[var(--muted)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--foreground)] sm:w-48"
            >
              <Search className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden truncate sm:inline">Search...</span>
              <kbd className="ml-auto hidden rounded-[2px] border border-[var(--border-color)] bg-[var(--surface)] px-1 py-0.5 font-mono text-[10px] sm:inline-block">
                Ctrl K
              </kbd>
            </button>

            <span data-tour="theme-toggle" className="inline-flex">
              <ThemeToggle />
            </span>

            {/* Notification Bell */}
            <div className="relative" ref={notifRef} data-tour="notifications">
              <button
                type="button"
                aria-label="Notifications"
                aria-expanded={notifOpen}
                onClick={() => {
                  setNotifOpen((prev) => !prev);
                  setAccountOpen(false);
                }}
                className="relative inline-flex h-9 w-9 items-center justify-center rounded-[2px] border border-[var(--border-color)] bg-[var(--surface-muted)]/60 text-[var(--foreground)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface-muted)] sm:h-8 sm:w-8"
              >
                <motion.span
                  animate={
                    unreadCount > 0 && !shouldReduceMotion
                      ? { rotate: [0, -12, 12, -8, 8, 0] }
                      : { rotate: 0 }
                  }
                  transition={{ duration: 0.5, ease: 'easeInOut' }}
                  className="inline-flex"
                >
                  <Bell className="h-4 w-4" aria-hidden="true" />
                </motion.span>
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 inline-flex h-4 min-w-4 items-center justify-center rounded-[2px] bg-red-600 px-1 font-mono text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </button>
              <AnimatePresence>
                {notifOpen && (
                  <motion.div
                    initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                    transition={{ duration: 0.14, ease: 'easeOut' }}
                    className="glass-panel fixed inset-x-3 top-16 z-40 rounded-[2px] border border-[var(--border-color)] sm:absolute sm:inset-x-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-80"
                  >
                    <div className="flex items-center justify-between border-b border-[var(--border-color)] px-4 py-2.5">
                      <span className="font-mono text-xs font-semibold text-[var(--foreground)]">
                        Notifications
                      </span>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={() => markAllNotificationsRead()}
                          className="font-mono text-[11px] text-[var(--primary)] hover:underline"
                        >
                          Mark all read
                        </button>
                      )}
                    </div>
                    <div className="max-h-72 divide-y divide-[var(--border-color)] overflow-y-auto">
                      {notifications.length === 0 ? (
                        <p className="p-4 font-mono text-xs text-[var(--muted)]">
                          No notifications yet.
                        </p>
                      ) : (
                        notifications.map((n) => (
                          <div
                            key={n.id}
                            className={`space-y-1 p-3 text-xs ${
                              n.is_read ? 'bg-transparent' : 'bg-[var(--surface-muted)]/60'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-[var(--foreground)]">
                                {n.title}
                              </span>
                              {!n.is_read && (
                                <button
                                  type="button"
                                  onClick={() => markNotificationRead(n.id)}
                                  className="font-mono text-[10px] text-[var(--primary)] hover:underline"
                                >
                                  Mark read
                                </button>
                              )}
                            </div>
                            <p className="text-[var(--muted)]">{n.body}</p>
                          </div>
                        ))
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Account Menu */}
            <div className="relative" ref={accountRef} data-tour="profile-menu">
              <button
                type="button"
                aria-label="Account menu"
                aria-expanded={accountOpen}
                onClick={() => {
                  setAccountOpen((prev) => !prev);
                  setNotifOpen(false);
                }}
                className="inline-flex h-9 items-center gap-2 rounded-[2px] border border-[var(--border-color)] bg-[var(--surface-muted)]/60 px-2 font-mono text-xs font-medium text-[var(--foreground)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface-muted)] sm:h-8 sm:pr-2.5"
              >
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-[2px] border border-[var(--border-strong)] bg-[var(--surface)] text-[10px] font-bold">
                  {userInitials}
                </span>
                <span className="hidden max-w-[8rem] truncate sm:inline">
                  {currentUser.first_name} {currentUser.last_name}
                </span>
                <ChevronDown
                  className="hidden h-3.5 w-3.5 text-[var(--muted)] sm:inline"
                  aria-hidden="true"
                />
              </button>

              {accountOpen && (
                <div className="glass-panel fixed inset-x-3 top-16 z-40 max-h-[calc(100dvh-5rem)] overflow-y-auto rounded-[2px] border border-[var(--border-color)] p-2 sm:absolute sm:inset-x-auto sm:right-0 sm:top-auto sm:mt-2 sm:max-h-none sm:w-64 sm:overflow-visible">
                  <div className="border-b border-[var(--border-color)] px-3 py-2.5">
                    <p className="truncate text-xs font-semibold text-[var(--foreground)]">
                      {currentUser.first_name} {currentUser.last_name}
                    </p>
                    <p className="mt-1 inline-flex rounded-[2px] border border-[var(--border-color)] bg-[var(--surface-muted)]/70 px-1.5 py-0.5 font-mono text-[10px] text-[var(--muted)]">
                      {positionLabel}
                    </p>
                  </div>

                  <div className="border-b border-[var(--border-color)] px-3 py-2.5">
                    <label
                      htmlFor="term-select"
                      className="mb-1 block font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]"
                    >
                      Academic term
                    </label>
                    <select
                      id="term-select"
                      aria-label="Academic term"
                      value={activeTerm.id}
                      onChange={(e) => setActiveTermId(e.target.value)}
                      className="w-full rounded-[2px] border border-[var(--border-color)] bg-[var(--surface-muted)] px-2.5 py-1.5 font-mono text-xs text-[var(--foreground)]"
                    >
                      {terms.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name} ({t.is_frozen ? 'FROZEN' : t.is_active ? 'ACTIVE' : 'INACTIVE'})
                        </option>
                      ))}
                    </select>
                  </div>

                  {canViewAs && (
                    <div className="space-y-2 border-b border-[var(--border-color)] px-3 py-2.5">
                      <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]">
                        View as (read-only)
                      </p>
                      <select
                        aria-label="View as role"
                        value={viewAsRole}
                        onChange={(e) => {
                          setViewAsRole(e.target.value as ViewAsProfile);
                          setViewAsError(null);
                        }}
                        className="min-h-[44px] w-full rounded-[2px] border border-[var(--border-color)] bg-[var(--surface-muted)] px-2.5 py-1.5 font-mono text-xs text-[var(--foreground)] sm:min-h-0"
                      >
                        {VIEW_AS_PROFILES.map((p) => (
                          <option key={p} value={p}>
                            {p}
                          </option>
                        ))}
                      </select>
                      {COMMITTEE_SCOPED_PROFILES.has(viewAsRole) && (
                        <select
                          aria-label="View as committee"
                          value={viewAsCommitteeId}
                          onChange={(e) => setViewAsCommitteeId(e.target.value)}
                          className="min-h-[44px] w-full rounded-[2px] border border-[var(--border-color)] bg-[var(--surface-muted)] px-2.5 py-1.5 font-mono text-xs text-[var(--foreground)] sm:min-h-0"
                        >
                          <option value="">All / No committee</option>
                          {committees.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                      )}
                      {viewAsError && (
                        <p className="font-mono text-[11px] text-red-600">{viewAsError}</p>
                      )}
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await setViewAs({
                              profile: viewAsRole,
                              committeeId: COMMITTEE_SCOPED_PROFILES.has(viewAsRole)
                                ? viewAsCommitteeId || null
                                : null,
                            });
                            if (!res.ok) {
                              setViewAsError(res.error ?? 'Failed to switch role.');
                            } else {
                              setViewAsError(null);
                              setAccountOpen(false);
                            }
                          }}
                          className="min-h-[44px] flex-1 rounded-[2px] bg-[var(--accent)] px-3 py-1.5 font-mono text-[11px] font-semibold text-[var(--accent-foreground)] hover:opacity-90 sm:min-h-0"
                        >
                          Apply
                        </button>
                        {viewAs && (
                          <button
                            type="button"
                            onClick={async () => {
                              await exitViewAs();
                              setAccountOpen(false);
                            }}
                            className="min-h-[44px] rounded-[2px] border border-[var(--border-color)] px-3 py-1.5 font-mono text-[11px] font-semibold text-[var(--foreground)] hover:bg-[var(--surface-muted)] sm:min-h-0"
                          >
                            Exit
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  <div className="pt-1">
                    <Link
                      href="/account"
                      onClick={() => setAccountOpen(false)}
                      className="flex items-center gap-2 rounded-[2px] px-3 py-2 font-mono text-xs text-[var(--foreground)] transition-colors hover:bg-[var(--surface-muted)]"
                    >
                      <User className="h-3.5 w-3.5 text-[var(--muted)]" aria-hidden="true" />
                      My Account
                    </Link>
                    <Link
                      href="/help"
                      onClick={() => setAccountOpen(false)}
                      className="flex items-center gap-2 rounded-[2px] px-3 py-2 font-mono text-xs text-[var(--foreground)] transition-colors hover:bg-[var(--surface-muted)]"
                    >
                      <HelpCircle className="h-3.5 w-3.5 text-[var(--muted)]" aria-hidden="true" />
                      Help &amp; Workflows
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        setAccountOpen(false);
                        replayCurrentTour();
                      }}
                      className="flex w-full items-center gap-2 rounded-[2px] px-3 py-2 font-mono text-xs text-[var(--foreground)] transition-colors hover:bg-[var(--surface-muted)]"
                    >
                      <PlayCircle
                        className="h-3.5 w-3.5 text-[var(--muted)]"
                        aria-hidden="true"
                      />
                      Replay tutorial
                    </button>
                    <Link
                      href="/privacy"
                      onClick={() => setAccountOpen(false)}
                      className="flex items-center gap-2 rounded-[2px] px-3 py-2 font-mono text-xs text-[var(--foreground)] transition-colors hover:bg-[var(--surface-muted)]"
                    >
                      <ShieldCheck
                        className="h-3.5 w-3.5 text-[var(--muted)]"
                        aria-hidden="true"
                      />
                      Privacy Notice
                    </Link>
                    <button
                      type="button"
                      onClick={handleSignOut}
                      className="flex w-full items-center gap-2 rounded-[2px] px-3 py-2 font-mono text-xs text-red-600 transition-colors hover:bg-red-50 dark:hover:bg-red-950/40"
                    >
                      <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                      Sign out
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>
        
        {viewAs && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-200 bg-amber-50 px-4 py-2 font-mono text-xs text-amber-800 sm:px-6 print:hidden">
            <span>
              Viewing as <strong>{viewAs.profile}</strong> (read-only preview).
            </span>
            <button
              type="button"
              onClick={() => exitViewAs()}
              className="rounded-[2px] border border-amber-300 bg-[var(--surface)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--foreground)] hover:bg-[var(--surface-muted)]"
            >
              Exit View-As
            </button>
          </div>
        )}

        {workspaceErrors.length > 0 && (
          <div className="border-b border-red-200 bg-red-50 px-4 py-2.5 font-mono text-xs text-red-700 sm:px-6 print:hidden">
            {workspaceErrors.join(' • ')}
          </div>
        )}
=======
          {/* ALWAYS VISIBLE */}
          <nav data-tour="sidebar-main" className="space-y-1">
            <Link href="/dashboard" className={navLinkClass('/dashboard')}>
              <LayoutDashboard className="h-4 w-4" /> Dashboard
            </Link>
            <Link href="/timeline" className={navLinkClass('/timeline')}>
              <GanttChart className="h-4 w-4" /> Timeline
            </Link>
            <Link href="/team" className={navLinkClass('/team')}>
              <Users className="h-4 w-4" /> Team Workload
            </Link>
            <Link href="/events" className={navLinkClass('/events')}>
              <Calendar className="h-4 w-4" /> Events
            </Link>
            <Link href="/roster" className={navLinkClass('/roster')}>
              <Users className="h-4 w-4" /> Member Roster
            </Link>
          </nav>

          {/* COMMITTEES (collapsible) */}
          {visibleCommittees.length > 0 && (
            <div data-tour="sidebar-committees" className="border-t border-[var(--border-color)] pt-3">
              <button
                type="button"
                onClick={() => toggleGroup('committees')}
                aria-expanded={isGroupOpen('committees')}
                className="flex w-full items-center justify-between rounded-lg px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)]"
              >
                <span>Committees</span>
                {isGroupOpen('committees') ? (
                  <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>
              {isGroupOpen('committees') && (
                <nav className="mt-1.5 space-y-0.5">
                  {visibleCommittees.map((c) => (
                    <Link
                      key={c.id}
                      href={`/committees/${c.slug}`}
                      className={navLinkClass(`/committees/${c.slug}`)}
                    >
                      <CheckSquare className="h-3.5 w-3.5" />
                      <span className="truncate">{c.name}</span>
                    </Link>
                  ))}
                </nav>
              )}
            </div>
          )}

          {/* GOVERNANCE (collapsible) */}
          {currentProfile !== 'NO_ACCESS' && (
            <div className="border-t border-[var(--border-color)] pt-3">
              <button
                type="button"
                onClick={() => toggleGroup('governance')}
                aria-expanded={isGroupOpen('governance')}
                className="flex w-full items-center justify-between rounded-lg px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)]"
              >
                <span>Governance</span>
                {isGroupOpen('governance') ? (
                  <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>
              {isGroupOpen('governance') && (
                <nav className="mt-1.5 space-y-1">
                  {canViewFinance && (
                    <>
                      <Link href="/finance" className={navLinkClass('/finance')}>
                        <DollarSign className="h-4 w-4" /> Finance Ledger
                      </Link>
                      <Link href="/property" className={navLinkClass('/property')}>
                        <Package className="h-4 w-4" /> Property & Assets
                      </Link>
                    </>
                  )}
                  {canViewSecretariat && (
                    <>
                      <Link href="/secretariat/minutes" className={navLinkClass('/secretariat/minutes')}>
                        <ClipboardList className="h-4 w-4" /> Minutes & Motions
                      </Link>
                      <Link href="/secretariat/papers" className={navLinkClass('/secretariat/papers')}>
                        <FileText className="h-4 w-4" /> Running Papers
                      </Link>
                      <Link href="/secretariat/attendance" className={navLinkClass('/secretariat/attendance')}>
                        <Users className="h-4 w-4" /> Attendance Records
                      </Link>
                    </>
                  )}
                  <Link href="/bulletins" className={navLinkClass('/bulletins')}>
                    <Bell className="h-4 w-4" /> Bulletins
                  </Link>
                  {canViewGrievances && (
                    <Link href="/grievances" className={navLinkClass('/grievances')}>
                      <ShieldAlert className="h-4 w-4" /> Grievances
                    </Link>
                  )}
                  <Link href="/partners" className={navLinkClass('/partners')}>
                    <Users className="h-4 w-4" /> Partners
                  </Link>
                  <Link href="/wiki" className={navLinkClass('/wiki')}>
                    <BookOpen className="h-4 w-4" /> Org Notes & Wiki
                  </Link>
                  {canViewAudit && (
                    <Link href="/audit" className={navLinkClass('/audit')}>
                      <History className="h-4 w-4" /> Immutable Audit Log
                    </Link>
                  )}
                </nav>
              )}
            </div>
          )}

          {/* ADMIN (collapsible) */}
          {canViewAudit && (
            <div className="border-t border-[var(--border-color)] pt-3">
              <button
                type="button"
                onClick={() => toggleGroup('admin')}
                aria-expanded={isGroupOpen('admin')}
                className="flex w-full items-center justify-between rounded-lg px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)]"
              >
                <span>Admin</span>
                {isGroupOpen('admin') ? (
                  <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>
              {isGroupOpen('admin') && (
                <nav className="mt-1.5 space-y-1">
                  <Link href="/admin/terms" className={navLinkClass('/admin/terms')}>
                    <Settings className="h-4 w-4" /> Term Administration
                  </Link>
                  <Link href="/admin/officers" className={navLinkClass('/admin/officers')}>
                    <Users className="h-4 w-4" /> Add Officer
                  </Link>
                  <Link href="/admin/login-failures" className={navLinkClass('/admin/login-failures')}>
                    <ShieldAlert className="h-4 w-4" /> Login Diagnostics
                  </Link>
                </nav>
              )}
            </div>
          )}

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6">
          {children}
        </main>
      </div>
    </div>
  );
}