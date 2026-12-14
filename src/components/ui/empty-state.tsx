import Link from 'next/link';
import type { ReactNode } from 'react';

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: { label: string; href: string } | ReactNode;
}) {
  const isLink = action && typeof action === 'object' && 'href' in action;
  return (
    <div className="rounded-lg border border-dashed border-slate-300 bg-white p-6 text-center">
      <p className="font-semibold text-slate-900">{title}</p>
      {description && <p className="mt-1 text-sm text-slate-600">{description}</p>}
      {isLink && (
        <Link
          href={(action as { href: string }).href}
          className="mt-4 inline-flex min-h-[44px] items-center rounded-md bg-slate-900 px-4 text-sm font-medium text-white hover:bg-slate-800"
        >
          {(action as { label: string }).label}
        </Link>
      )}
    </div>
  );
}
