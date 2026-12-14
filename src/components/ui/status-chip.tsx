import { AlertCircle, CheckCircle2, Circle, Clock, Eye, Lock, XCircle } from 'lucide-react';

// Color plus icon plus text, so meaning never depends on color alone (UI-2).
const STYLES: Record<string, { label: string; cls: string; Icon: typeof Circle }> = {
  TODO: { label: 'To do', cls: 'bg-slate-100 text-slate-800', Icon: Circle },
  IN_PROGRESS: { label: 'In progress', cls: 'bg-blue-100 text-blue-900', Icon: Clock },
  FOR_REVIEW: { label: 'For review', cls: 'bg-amber-100 text-amber-900', Icon: Eye },
  VERIFIED: { label: 'Verified', cls: 'bg-emerald-100 text-emerald-900', Icon: CheckCircle2 },
  CANCELLED: { label: 'Cancelled', cls: 'bg-slate-200 text-slate-700', Icon: XCircle },
  DRAFT: { label: 'Draft', cls: 'bg-slate-100 text-slate-800', Icon: Circle },
  FOR_VERIFICATION: { label: 'Awaiting verification', cls: 'bg-amber-100 text-amber-900', Icon: Eye },
  FOR_SEC_REVIEW: { label: 'Secretariat review', cls: 'bg-amber-100 text-amber-900', Icon: Eye },
  FOR_EXEC_SIGN: { label: 'Awaiting Exec sign', cls: 'bg-blue-100 text-blue-900', Icon: Clock },
  APPROVED: { label: 'Approved', cls: 'bg-emerald-100 text-emerald-900', Icon: CheckCircle2 },
  NEEDS_REVISION: { label: 'Needs revision', cls: 'bg-red-100 text-red-900', Icon: AlertCircle },
  LOCKED: { label: 'Locked', cls: 'bg-slate-800 text-white', Icon: Lock },
  SCHEDULED: { label: 'Scheduled', cls: 'bg-blue-100 text-blue-900', Icon: Clock },
  CONCLUDED: { label: 'Concluded', cls: 'bg-emerald-100 text-emerald-900', Icon: CheckCircle2 },
};

export function StatusChip({ status }: { status: string }) {
  const style = STYLES[status] ?? { label: status.replace(/_/g, ' ').toLowerCase(), cls: 'bg-slate-100 text-slate-800', Icon: Circle };
  const { Icon } = style;
  return (
    <span className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs font-semibold ${style.cls}`}>
      <Icon className="h-3 w-3" aria-hidden="true" />
      {style.label}
    </span>
  );
}
