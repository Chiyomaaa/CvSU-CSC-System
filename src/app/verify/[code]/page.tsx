import { createClient } from '@/lib/supabase/server';

export default async function VerifyReportPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const supabase = await createClient();
  const { data } = await supabase.rpc('verify_report_code', { p_code: code });
  const match = Array.isArray(data) ? data[0] : data;

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
      <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-6 space-y-3">
        <p className="font-mono text-xs font-bold uppercase text-slate-400">
          CSC Official Report Verification
        </p>
        <h1 className="text-xl font-bold text-slate-900">Code: {code.toUpperCase()}</h1>
        {match ? (
          <div className="rounded-md border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-900 space-y-1">
            <p className="font-semibold">Valid Official Report</p>
            <p>Type: {match.report_type}</p>
            <p>Generated: {new Date(match.created_at).toLocaleString()}</p>
            <p className="font-mono break-all">Hash: {match.content_hash}</p>
          </div>
        ) : (
          <div className="rounded-md border border-red-200 bg-red-50 p-4 text-xs text-red-800">
            No matching official report snapshot found for this verification code.
          </div>
        )}
      </div>
    </div>
  );
}
