import { ReplayTutorialButton } from '@/components/replay-tutorial-button';

export default function HelpPage() {
  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Help & Approval Workflows</h1>
          <p className="text-sm text-slate-500">
            Plain-language guide to using the Computer Science Clique Organization System.
          </p>
        </div>
        <ReplayTutorialButton />
      </div>

      <div className="rounded-lg border border-slate-200 bg-white p-5 space-y-3 text-sm text-slate-700">
        <h2 className="font-semibold text-slate-900">1. Tasks & Deliverables</h2>
        <p>
          Move your assigned task from <strong>TODO</strong> → <strong>IN_PROGRESS</strong> →{' '}
          <strong>FOR_REVIEW</strong> by attaching a valid Google Drive or Google Docs link. A Committee Lead or Exec Board member (other than you) verifies it to 100%.
        </p>

        <h2 className="font-semibold text-slate-900 pt-2">2. Events & Running Papers</h2>
        <p>
          Events start as <strong>DRAFT</strong>. Submit an Activity Proposal under{' '}
          <strong>Running Papers</strong> (Secretariat reviews, then Exec Board approves). Once approved, the event can transition to <strong>SCHEDULED</strong>.
        </p>

        <h2 className="font-semibold text-slate-900 pt-2">3. Finance & Receipts</h2>
        <p>
          Disbursements require a receipt URL and three distinct people: the recorder, the Treasurer (approves), and the Auditor (settles).
        </p>

        <h2 className="font-semibold text-slate-900 pt-2">4. Who to Contact</h2>
        <p>
          For account provisioning, password resets, or role updates, contact the CSC Secretary, President, or Faculty Adviser (System Steward).
        </p>
      </div>
    </div>
  );
}
