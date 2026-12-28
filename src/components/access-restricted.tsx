import Link from 'next/link';

export function AccessRestricted() {
  return (
    <main className="fixed inset-0 z-[100] flex min-h-screen flex-col overflow-y-auto bg-[#080b0f] px-5 text-slate-100">
      <header className="flex items-center justify-between border-b border-white/10 py-3 font-mono text-[10px] uppercase tracking-wide text-slate-400 sm:text-xs">
        <span className="flex items-center gap-2">
          <span className="h-1.5 w-1.5 rounded-full bg-red-500" />
          Access Control // Restricted
        </span>
        <span>Error 403</span>
      </header>

      <section className="flex flex-1 flex-col items-center justify-center py-12 text-center">
        <div className="relative mb-7 flex h-32 w-32 items-center justify-center text-sky-400">
          <span className="absolute inset-2 rounded-full border border-sky-400/20" />
          <span className="absolute inset-5 rounded-full border border-sky-400/30" />
          <svg
            aria-hidden="true"
            viewBox="0 0 64 64"
            fill="none"
            className="h-16 w-16 drop-shadow-[0_0_18px_rgba(56,189,248,0.65)]"
            stroke="currentColor"
            strokeWidth="1.5"
          >
            <path d="M20 27v-8a12 12 0 0 1 24 0v8" />
            <rect x="12" y="27" width="40" height="29" rx="4" />
            <circle cx="32" cy="39" r="2" />
            <path d="M32 41v6" />
          </svg>
          <span className="absolute left-0 top-1/2 h-px w-5 bg-sky-400/50" />
          <span className="absolute right-0 top-1/2 h-px w-5 bg-sky-400/50" />
        </div>

        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Access Restricted</h1>
        <p className="mt-2 max-w-md font-mono text-xs leading-relaxed text-slate-400 sm:text-sm">
          You must be an authorized Clique administrator to view this page.
        </p>

        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            href="/admin/login"
            className="rounded-lg border border-slate-600 bg-slate-900/80 px-4 py-2 text-xs font-semibold transition-colors hover:border-sky-400/70 hover:bg-slate-800"
          >
            Go to Login
          </Link>
          <Link
            href="/dashboard"
            className="rounded-lg border border-slate-600 bg-slate-900/80 px-4 py-2 text-xs font-semibold transition-colors hover:border-sky-400/70 hover:bg-slate-800"
          >
            Back to Home
          </Link>
        </div>
      </section>

      <footer className="flex flex-wrap items-end justify-between gap-4 border-t border-white/10 py-4 font-mono text-[9px] uppercase tracking-wide text-slate-500 sm:text-[10px]">
        <div>
          <p>Verification Required · System Logged</p>
          <p className="mt-1 text-[8px] text-slate-600">Computer Science Clique // Access Control</p>
        </div>
        <p>Computer Science Clique // 2026 — Present</p>
      </footer>
    </main>
  );
}
