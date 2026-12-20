'use client';

import React, { useEffect, useState } from 'react';
import { Command } from 'cmdk';
import { useRouter } from 'next/navigation';
import {
  BookOpen,
  Calendar,
  CheckSquare,
  FileText,
  LayoutDashboard,
  Search,
  Users,
} from 'lucide-react';
import type { Committee, RunningPaper, Task } from '@/lib/types';

interface CommandSearchProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tasks: Task[];
  runningPapers: RunningPaper[];
  wikiPages: { id: string; slug: string; title: string }[];
  committees: Committee[];
}

export function CommandSearch({
  open,
  onOpenChange,
  tasks,
  runningPapers,
  wikiPages,
  committees,
}: CommandSearchProps) {
  const router = useRouter();
  const [search, setSearch] = useState('');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        onOpenChange(!open);
      } else if (e.key === 'Escape' && open) {
        onOpenChange(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onOpenChange]);

  const runCommand = (href: string) => {
    onOpenChange(false);
    setSearch('');
    router.push(href);
  };

  if (!open) return null;

  const q = search.trim().toLowerCase();
  const matchedTasks = tasks
    .filter((t) => !q || t.title.toLowerCase().includes(q))
    .slice(0, 6);
  const matchedPapers = runningPapers
    .filter(
      (p) =>
        !q ||
        p.title.toLowerCase().includes(q) ||
        p.control_number.toLowerCase().includes(q)
    )
    .slice(0, 5);
  const matchedWiki = wikiPages
    .filter((w) => !q || w.title.toLowerCase().includes(q))
    .slice(0, 5);

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 p-4 pt-[14vh] backdrop-blur-[2px]"
      onClick={() => onOpenChange(false)}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Global search"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-[var(--border-color)] bg-[var(--surface)] shadow-2xl"
      >
        <Command label="Global search" shouldFilter={false}>
          <div className="flex items-center gap-2.5 border-b border-[var(--border-color)] px-4 py-3">
            <Search className="h-4 w-4 shrink-0 text-[var(--muted)]" aria-hidden="true" />
            <Command.Input
              autoFocus
              value={search}
              onValueChange={setSearch}
              placeholder="Search tasks, running papers, wiki, or jump to a page..."
              className="w-full bg-transparent text-sm text-[var(--foreground)] placeholder:text-[var(--muted)] focus:outline-none"
            />
            <kbd className="hidden rounded border border-[var(--border-color)] bg-[var(--surface-muted)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--muted)] sm:inline-block">
              ESC
            </kbd>
          </div>

          <Command.List className="max-h-80 overflow-y-auto p-2 text-sm">
            {matchedTasks.length === 0 &&
              matchedPapers.length === 0 &&
              matchedWiki.length === 0 && (
                <Command.Empty className="px-3 py-8 text-center text-xs text-[var(--muted)]">
                  No matching tasks, papers, or wiki pages.
                </Command.Empty>
              )}

            {!q && (
              <Command.Group
                heading="Quick navigation"
                className="px-2 py-1.5 text-[11px] font-semibold text-[var(--muted)]"
              >
                {[
                  { label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
                  { label: 'Timeline', href: '/timeline', icon: Calendar },
                  { label: 'Team Workload', href: '/team', icon: Users },
                  { label: 'Events & Workspaces', href: '/events', icon: Calendar },
                  { label: 'Member Roster', href: '/roster', icon: Users },
                  { label: 'Running Papers', href: '/secretariat/papers', icon: FileText },
                  { label: 'Org Notes & Wiki', href: '/wiki', icon: BookOpen },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <Command.Item
                      key={item.href}
                      value={item.label}
                      onSelect={() => runCommand(item.href)}
                      className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-[var(--foreground)] data-[selected=true]:bg-[var(--surface-muted)]"
                    >
                      <Icon className="h-3.5 w-3.5 text-[var(--muted)]" aria-hidden="true" />
                      <span>{item.label}</span>
                    </Command.Item>
                  );
                })}
              </Command.Group>
            )}

            {matchedTasks.length > 0 && (
              <Command.Group
                heading="Tasks"
                className="px-2 py-1.5 text-[11px] font-semibold text-[var(--muted)]"
              >
                {matchedTasks.map((t) => {
                  const com = committees.find((c) => c.id === t.committee_id);
                  return (
                    <Command.Item
                      key={t.id}
                      value={`task-${t.id}-${t.title}`}
                      onSelect={() => runCommand(`/committees/${com?.slug ?? 'media-event'}`)}
                      className="flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-[var(--foreground)] data-[selected=true]:bg-[var(--surface-muted)]"
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <CheckSquare className="h-3.5 w-3.5 shrink-0 text-[var(--muted)]" aria-hidden="true" />
                        <span className="truncate">{t.title}</span>
                      </span>
                      <span className="shrink-0 rounded bg-[var(--surface-muted)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--muted)]">
                        {t.status}
                      </span>
                    </Command.Item>
                  );
                })}
              </Command.Group>
            )}

            {matchedPapers.length > 0 && (
              <Command.Group
                heading="Running Papers"
                className="px-2 py-1.5 text-[11px] font-semibold text-[var(--muted)]"
              >
                {matchedPapers.map((p) => (
                  <Command.Item
                    key={p.id}
                    value={`paper-${p.id}-${p.control_number}-${p.title}`}
                    onSelect={() => runCommand('/secretariat/papers')}
                    className="flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-[var(--foreground)] data-[selected=true]:bg-[var(--surface-muted)]"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <FileText className="h-3.5 w-3.5 shrink-0 text-[var(--muted)]" aria-hidden="true" />
                      <span className="truncate">
                        {p.control_number} - {p.title}
                      </span>
                    </span>
                    <span className="shrink-0 rounded bg-[var(--surface-muted)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--muted)]">
                      Paper
                    </span>
                  </Command.Item>
                ))}
              </Command.Group>
            )}

            {matchedWiki.length > 0 && (
              <Command.Group
                heading="Wiki"
                className="px-2 py-1.5 text-[11px] font-semibold text-[var(--muted)]"
              >
                {matchedWiki.map((w) => (
                  <Command.Item
                    key={w.id}
                    value={`wiki-${w.id}-${w.title}`}
                    onSelect={() => runCommand('/wiki')}
                    className="flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-[var(--foreground)] data-[selected=true]:bg-[var(--surface-muted)]"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <BookOpen className="h-3.5 w-3.5 shrink-0 text-[var(--muted)]" aria-hidden="true" />
                      <span className="truncate">{w.title}</span>
                    </span>
                    <span className="shrink-0 rounded bg-[var(--surface-muted)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--muted)]">
                      Wiki
                    </span>
                  </Command.Item>
                ))}
              </Command.Group>
            )}
          </Command.List>
        </Command>
      </div>
    </div>
  );
}
