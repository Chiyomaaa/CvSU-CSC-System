import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="min-h-[60vh] flex items-center justify-center p-6">
      <div className="max-w-md text-center space-y-3">
        <p className="font-mono text-xs font-bold uppercase text-slate-400">404</p>
        <h1 className="text-2xl font-bold text-slate-900">Page Not Found</h1>
        <p className="text-sm text-slate-500">
          The page you requested could not be found or is unavailable.
        </p>
        <Link
          href="/dashboard"
          className="inline-block rounded-md bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
        >
          Back to Dashboard
        </Link>
      </div>
    </div>
  );
}
