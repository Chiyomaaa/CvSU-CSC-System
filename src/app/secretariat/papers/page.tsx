'use client';

import React, { useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { useCsc } from '@/components/csc-provider';
import { DataTable, type Column } from '@/components/data-table';
import { Button, Field, Input, Select, StatusChip } from '@/components/ui';
import { EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import type { PaperType, RunningPaper } from '@/lib/types';

const PAPER_TYPES: { value: PaperType; label: string }[] = [
  { value: 'ACTIVITY_PROPOSAL', label: 'Activity proposal' },
  { value: 'EXCUSE_LETTER', label: 'Excuse letter' },
  { value: 'RESOLUTION', label: 'Resolution' },
  { value: 'ACCOMPLISHMENT_REPORT', label: 'Accomplishment report' },
];

export default function RunningPapersPage() {
  const { activeTerm, runningPapers, currentProfile, isReadOnly, advancePaperStatus, addPaper } = useCsc();
  const termPapers = runningPapers.filter((p) => p.academic_term_id === activeTerm.id);

  const canSecReview = !isReadOnly && (currentProfile === 'SECRETARIAT' || currentProfile === 'EXEC_BOARD');
  const canExecApprove = !isReadOnly && currentProfile === 'EXEC_BOARD';

  const [title, setTitle] = useState('');
  const [paperType, setPaperType] = useState<PaperType>('ACTIVITY_PROPOSAL');
  const [docUrl, setDocUrl] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setFormError(null);
    if (!title.trim()) return setFormError('Enter a title for the paper.');
    setSaving(true);
    const res = await addPaper({ title, paper_type: paperType, google_doc_url: docUrl });
    setSaving(false);
    if (!res.ok) return setFormError(res.error ?? 'Could not save the paper.');
    setTitle('');
    setDocUrl('');
  };

  const columns: Column<RunningPaper>[] = [
    {
      key: 'control',
      label: 'Control No.',
      sortValue: (p) => p.control_number,
      render: (p) => <span className="font-mono text-xs font-semibold">{p.control_number}</span>,
    },
    {
      key: 'title',
      label: 'Title',
      sortValue: (p) => p.title,
      render: (p) => (
        <span className="font-medium">
          {p.title}
          <span className="block font-mono text-[11px] text-slate-500">{p.paper_type}</span>
        </span>
      ),
    },
    {
      key: 'doc',
      label: 'Document',
      render: (p) => (
        <a
          href={p.google_doc_url}
          target="_blank"
          rel="noreferrer"
          className="inline-flex min-h-[44px] items-center gap-1 text-blue-700 hover:underline md:min-h-0"
        >
          Google Doc <ExternalLink className="h-3 w-3" aria-hidden="true" />
          <span className="sr-only">(opens in new tab)</span>
        </a>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      sortValue: (p) => p.status,
      render: (p) => <StatusChip status={p.status} />,
    },
    {
      key: 'route',
      label: 'Routing',
      render: (p) => (
        <div className="flex flex-wrap gap-2">
          {p.status === 'DRAFT' && !isReadOnly && (
            <Button className="px-2.5 py-1 text-xs" onClick={() => advancePaperStatus(p.id, 'FOR_SEC_REVIEW')}>
              Submit to Sec
            </Button>
          )}
          {p.status === 'FOR_SEC_REVIEW' && canSecReview && (
            <Button className="px-2.5 py-1 text-xs" onClick={() => advancePaperStatus(p.id, 'FOR_EXEC_SIGN')}>
              Endorse to Exec
            </Button>
          )}
          {p.status === 'FOR_EXEC_SIGN' && canExecApprove && (
            <Button className="px-2.5 py-1 text-xs" onClick={() => advancePaperStatus(p.id, 'APPROVED')}>
              Approve
            </Button>
          )}
          {p.status === 'NEEDS_REVISION' && <span className="text-xs text-slate-600">{p.revision_remarks}</span>}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Running Papers & Templates"
        description="Control-numbered registry: DRAFT → FOR_SEC_REVIEW → FOR_EXEC_SIGN → APPROVED. Numbers are assigned automatically."
      />

      {!isReadOnly && (
        <form
          onSubmit={handleCreate}
          aria-label="New paper"
          className="space-y-3 rounded-lg border border-slate-200 bg-white p-4"
        >
          <h2 className="text-sm font-semibold text-slate-900">New paper</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Field label="Title">
              {(p) => <Input {...p} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={255} />}
            </Field>
            <Field label="Type">
              {(p) => (
                <Select {...p} value={paperType} onChange={(e) => setPaperType(e.target.value as PaperType)}>
                  {PAPER_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <Field label="Google Doc link" hint="https://docs.google.com/… or https://drive.google.com/…">
              {(p) => (
                <Input
                  {...p}
                  type="url"
                  inputMode="url"
                  autoComplete="off"
                  value={docUrl}
                  onChange={(e) => setDocUrl(e.target.value)}
                  placeholder="https://docs.google.com/document/d/…"
                />
              )}
            </Field>
          </div>
          {formError && (
            <p role="alert" className="text-sm font-medium text-red-700">
              {formError}
            </p>
          )}
          <div className="flex justify-end">
            <Button type="submit" loading={saving}>
              Save paper
            </Button>
          </div>
        </form>
      )}

      {termPapers.length === 0 ? (
        <EmptyState
          title="No papers yet"
          description={isReadOnly ? 'This term is read-only.' : 'Add the first paper above.'}
        />
      ) : (
        <DataTable
          rows={termPapers}
          columns={columns}
          searchPlaceholder="Search papers…"
          searchFilter={(p, q) =>
            p.title.toLowerCase().includes(q) || p.control_number.toLowerCase().includes(q)
          }
        />
      )}
    </div>
  );
}
