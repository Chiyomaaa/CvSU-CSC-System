'use client';

import React, { useEffect, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import {
  Bell,
  BookOpen,
  Calendar,
  CheckSquare,
  ClipboardList,
  DollarSign,
  FileText,
  History,
  LayoutDashboard,
  Lock,
  Menu,
  Package,
  Search,
  Settings,
  ShieldAlert,
  Moon,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { useCsc } from './csc-provider';
import { IdleTimeout } from './idle-timeout';

// Theme toggle (UI-3). Stores an explicit light/dark choice; storage can throw, so every access is guarded.
function readSavedTheme(): 'light' | 'dark' | null {
  try {
    const saved = localStorage.getItem('csc-theme');
    return saved === 'light' || saved === 'dark' ? saved : null;
  } catch {
    return null;
  }
}
const subscribeTheme = (cb: () => void) => {
  window.addEventListener('storage', cb);
  return () => window.removeEventListener('storage', cb);
};

function ThemeToggle() {
  const [overrideTheme, setOverrideTheme] = useState<'light' | 'dark' | null>(null);
  const saved = useSyncExternalStore(subscribeTheme, readSavedTheme, () => null);
  const theme = overrideTheme ?? saved;
  const systemDark = typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches;
  const effective = theme ?? (systemDark ? 'dark' : 'light');
  const next = effective === 'dark' ? 'light' : 'dark';
  return (
    <button
      type="button"
      aria-label={`Switch to ${next} mode`}
      onClick={() => {
        setOverrideTheme(next);
        document.documentElement.dataset.theme = next;
        try {
          localStorage.setItem('csc-theme', next);
        } catch {
          /* storage blocked: applies for this page only */
        }
      }}
      className="inline-flex h-11 w-11 items-center justify-center rounded-md border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 sm:h-9 sm:w-9"
    >
      {effective === 'dark' ? <Sun className="h-4 w-4" aria-hidden="true" /> : <Moon className="h-4 w-4" aria-hidden="true" />}
    </button>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    terms,
    activeTerm,
    setActiveTermId,
    isReadOnly,
    currentUser,
    currentAssignment,
    currentProfile,
    committees,
    tasks,
    runningPapers,
    wikiPages,
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
    privacyAcknowledged,
  } = useCsc();

  const [searchQuery, setSearchQuery] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  // Members must acknowledge the Data Privacy Notice before using the system (UI item 16).
  // Paths the notice page needs, plus check-in and account (for sign-out), stay reachable.
  useEffect(() => {
    const exempt = ['/privacy', '/help', '/checkin', '/account'].some((p) => pathname.startsWith(p));
    if (privacyAcknowledged === false && !exempt) router.replace('/privacy');
  }, [privacyAcknowledged, pathname, router]);

  // Escape closes the phone/tablet drawer.
  useEffect(() => {
    if (!mobileNavOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileNavOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileNavOpen]);

  if (
    pathname.startsWith('/login') ||
    pathname.startsWith('/forgot-password') ||
    pathname.startsWith('/reset-password')
  ) {
    return <>{children}</>;
  }

  const handleSignOut = async () => {
    const supabase = createClient();
    if (supabase) await supabase.auth.signOut();
    router.push('/login');
    router.refresh();
  };
  const signedIn = privacyAcknowledged !== null;

  const canViewFinance =
    currentProfile === 'EXEC_BOARD' || currentProfile === 'FINANCE_STAFF' || currentProfile === 'STEWARD';
  const canViewAudit = currentProfile === 'EXEC_BOARD' || currentProfile === 'STEWARD';

  const navLinkClass = (href: string) => {
    const active = pathname === href || pathname.startsWith(href + '/');
    return `flex min-h-[44px] items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors lg:min-h-0 ${
      active
        ? 'bg-slate-900 text-white'
        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
    }`;
  };

  const unreadCount = notifications.filter((n) => !n.is_read).length;
  const q = searchQuery.trim().toLowerCase();
  const searchResults = q
    ? [
        ...tasks
          .filter((t) => t.title.toLowerCase().includes(q))
          .slice(0, 4)
          .map((t) => {
            const com = committees.find((c) => c.id === t.committee_id);
            return { label: t.title, kind: 'Task', href: `/committees/${com?.slug ?? 'media-event'}` };
          }),
        ...runningPapers
          .filter((p) => p.title.toLowerCase().includes(q) || p.control_number.toLowerCase().includes(q))
          .slice(0, 4)
          .map((p) => ({ label: `${p.control_number} — ${p.title}`, kind: 'Paper', href: '/secretariat/papers' })),
        ...wikiPages
          .filter((w) => w.title.toLowerCase().includes(q))
          .slice(0, 3)
          .map((w) => ({ label: w.title, kind: 'Wiki', href: '/wiki' })),
      ]
    : [];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white px-3 py-2.5 sm:px-4 print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label={mobileNavOpen ? 'Close navigation' : 'Open navigation'}
              aria-expanded={mobileNavOpen}
              aria-controls="app-sidebar"
              onClick={() => setMobileNavOpen((prev) => !prev)}
              className="lg:hidden inline-flex h-11 w-11 items-center justify-center rounded-md border border-slate-200 text-slate-700 hover:bg-slate-100 sm:h-9 sm:w-9"
            >
              {mobileNavOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
            <Link href="/dashboard" className="flex items-center gap-2 font-bold text-slate-900 tracking-tight">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded bg-slate-900 text-xs font-mono text-white">
                CSC
              </span>
              <span className="hidden md:inline">Computer Science Clique</span>
            </Link>

            <div className="h-5 w-px bg-slate-200" />

            {/* Academic Term Selector */}
            <div className="flex min-w-0 items-center gap-2">
              <label htmlFor="term-select" className="hidden text-xs font-medium text-slate-500 sm:inline">
                Term:
              </label>
              <select
                id="term-select"
                aria-label="Academic term"
                value={activeTerm.id}
                onChange={(e) => setActiveTermId(e.target.value)}
                className="max-w-[10rem] truncate rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-800 sm:max-w-none"
              >
                {terms.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.is_frozen ? 'FROZEN' : t.is_active ? 'ACTIVE' : 'INACTIVE'})
                  </option>
                ))}
              </select>
              {isReadOnly && (
                <span className="inline-flex items-center gap-1 rounded bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">
                  <Lock className="h-3 w-3" /> READ-ONLY
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            {/* Quick Search */}
            <div className="relative hidden md:block">
              <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search tasks, papers, wiki..."
                className="w-60 rounded-md border border-slate-300 bg-slate-50 pl-8 pr-3 py-1 text-xs text-black focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
              {searchResults.length > 0 && (
                <div className="absolute left-0 mt-1 w-72 rounded-md border border-slate-200 bg-white shadow-lg z-40 divide-y divide-slate-100">
                  {searchResults.map((r, i) => (
                    <Link
                      key={i}
                      href={r.href}
                      onClick={() => setSearchQuery('')}
                      className="flex items-center justify-between px-3 py-2 text-xs hover:bg-slate-50"
                    >
                      <span className="truncate font-medium text-slate-900 pr-2">{r.label}</span>
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-600 shrink-0">
                        {r.kind}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </div>

            <ThemeToggle />

            {/* Notification Bell */}
            <div className="relative">
              <button
                type="button"
                aria-label="Notifications"
                aria-expanded={notifOpen}
                onClick={() => setNotifOpen((prev) => !prev)}
                className="relative inline-flex h-11 w-11 items-center justify-center rounded-md border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 sm:h-9 sm:w-9"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="fixed inset-x-3 top-14 z-40 rounded-md border sm:absolute sm:inset-x-auto sm:right-0 sm:top-auto sm:mt-1 sm:w-80 border border-slate-200 bg-white shadow-lg z-40">
                  <div className="flex items-center justify-between border-b border-slate-100 px-3 py-2">
                    <span className="text-xs font-semibold text-slate-900">Notifications</span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={() => markAllNotificationsRead()}
                        className="text-[11px] font-medium text-blue-600 hover:underline"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                    {notifications.length === 0 ? (
                      <p className="p-3 text-xs text-slate-500">No notifications yet.</p>
                    ) : (
                      notifications.map((n) => (
                        <div
                          key={n.id}
                          className={`p-3 text-xs space-y-1 ${n.is_read ? 'bg-white' : 'bg-amber-50/60'}`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-slate-900">{n.title}</span>
                            {!n.is_read && (
                              <button
                                type="button"
                                onClick={() => markNotificationRead(n.id)}
                                className="text-[10px] text-blue-600 hover:underline"
                              >
                                Mark read
                              </button>
                            )}
                          </div>
                          <p className="text-slate-600">{n.body}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Authenticated User & Sign Out */}
            <div className="flex min-w-0 items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1">
              <span className="hidden truncate text-xs font-semibold text-slate-800 sm:inline">
                {currentUser.first_name} {currentUser.last_name}
              </span>
              <span className="hidden rounded bg-slate-200 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-700 md:inline">
                {(currentAssignment as { position?: string } | undefined)?.position ?? currentProfile}
              </span>
              <button
                type="button"
                onClick={handleSignOut}
                className="ml-1 min-h-[44px] px-1 text-[11px] font-medium text-slate-500 hover:text-slate-900 sm:min-h-0"
              >
                Sign out
              </button>
            </div>
          </div>
        </div>
      </header>

      {signedIn && <IdleTimeout onTimeout={handleSignOut} />}

      <div className="flex flex-1">
        {/* Sidebar */}
        {mobileNavOpen && (
          <button
            type="button"
            aria-label="Close navigation"
            onClick={() => setMobileNavOpen(false)}
            className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden"
          />
        )}
        <aside
          id="app-sidebar"
          aria-label="Main navigation"
          onClick={(e) => {
            // Following a link closes the drawer on phones and tablets.
            if ((e.target as HTMLElement).closest('a')) setMobileNavOpen(false);
          }}
          className={`w-64 shrink-0 border-r border-slate-200 bg-white p-4 space-y-6 print:hidden ${
            mobileNavOpen
              ? 'fixed inset-y-0 left-0 z-40 block h-dvh w-72 max-w-[85vw] overflow-y-auto shadow-xl'
              : 'hidden lg:block'
          }`}
        >
          <div className="flex items-center justify-between lg:hidden">
            <span className="text-sm font-semibold text-slate-900">Navigation</span>
            <button
              type="button"
              aria-label="Close navigation"
              onClick={() => setMobileNavOpen(false)}
              className="inline-flex h-11 w-11 items-center justify-center rounded-md text-slate-700 hover:bg-slate-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          {/* EXECUTION ZONE */}
          <div>
            <p className="px-3 mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Execution Zone
            </p>
            <nav className="space-y-1">
              <Link href="/dashboard" className={navLinkClass('/dashboard')}>
                <LayoutDashboard className="h-4 w-4" /> Dashboard
              </Link>
              <Link href="/events" className={navLinkClass('/events')}>
                <Calendar className="h-4 w-4" /> Events & Workspaces
              </Link>
              <Link href="/roster" className={navLinkClass('/roster')}>
                <Users className="h-4 w-4" /> Member Roster
              </Link>
            </nav>

            <p className="px-3 mt-4 mb-1.5 text-[11px] font-semibold text-slate-400">
              Committees (6 Boards)
            </p>
            <nav className="space-y-0.5">
              {committees.map((c) => (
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
          </div>

          {/* GOVERNANCE ZONE */}
          <div>
            <p className="px-3 mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Governance Zone
            </p>
            <nav className="space-y-1">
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
              <Link href="/secretariat/minutes" className={navLinkClass('/secretariat/minutes')}>
                <ClipboardList className="h-4 w-4" /> Minutes & Motions
              </Link>
              <Link href="/secretariat/papers" className={navLinkClass('/secretariat/papers')}>
                <FileText className="h-4 w-4" /> Running Papers
              </Link>
              <Link href="/secretariat/attendance" className={navLinkClass('/secretariat/attendance')}>
                <Users className="h-4 w-4" /> Attendance Records
              </Link>
              <Link href="/bulletins" className={navLinkClass('/bulletins')}>
                <Bell className="h-4 w-4" /> Bulletins
              </Link>
              <Link href="/grievances" className={navLinkClass('/grievances')}>
                <ShieldAlert className="h-4 w-4" /> Grievances
              </Link>
              <Link href="/partners" className={navLinkClass('/partners')}>
                <Users className="h-4 w-4" /> Partners
              </Link>
              {canViewAudit && (
                <Link href="/audit" className={navLinkClass('/audit')}>
                  <History className="h-4 w-4" /> Immutable Audit Log
                </Link>
              )}
            </nav>
          </div>

          {/* CONTINUITY ZONE */}
          <div>
            <p className="px-3 mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Continuity Zone
            </p>
            <nav className="space-y-1">
              <Link href="/wiki" className={navLinkClass('/wiki')}>
                <BookOpen className="h-4 w-4" /> Org Notes & Wiki
              </Link>
              <Link href="/account" className={navLinkClass('/account')}>
                <Users className="h-4 w-4" /> My Account
              </Link>
              <Link href="/help" className={navLinkClass('/help')}>
                <BookOpen className="h-4 w-4" /> Help & Workflows
              </Link>
              <Link href="/privacy" className={navLinkClass('/privacy')}>
                <ShieldAlert className="h-4 w-4" /> Privacy Notice
              </Link>
              <Link href="/admin/terms" className={navLinkClass('/admin/terms')}>
                <Settings className="h-4 w-4" /> Term Administration
              </Link>
              {canViewAudit && (
                <>
                  <Link href="/admin/officers" className={navLinkClass('/admin/officers')}>
                    <Users className="h-4 w-4" /> Add Officer
                  </Link>
                  <Link href="/admin/login-failures" className={navLinkClass('/admin/login-failures')}>
                    <ShieldAlert className="h-4 w-4" /> Login Diagnostics
                  </Link>
                </>
              )}
            </nav>
          </div>

          {!canViewFinance && (
            <div className="rounded-md border border-slate-200 bg-slate-50 p-2.5 text-[11px] text-slate-500 flex items-start gap-2">
              <ShieldAlert className="h-4 w-4 shrink-0 text-slate-400 mt-0.5" />
              <span>Finance & Property modules are hidden for {currentProfile}.</span>
            </div>
          )}
        </aside>

        {/* Main Workspace */}
        <main id="main" tabIndex={-1} className="min-w-0 flex-1 p-4 sm:p-6 max-w-7xl mx-auto w-full focus:outline-none">
          {children}
        </main>
      </div>
    </div>
  );
}
