'use client';

import React, { useState } from 'react';
import { ExternalLink, Plus, ShieldAlert } from 'lucide-react';
import { useCsc } from '@/components/csc-provider';
import { DataTable, type Column } from '@/components/data-table';
import { FinanceLedgerEntry, TransactionType } from '@/lib/types';

export default function FinancePage() {
  const {
    activeTerm,
    financeLedger,
    currentProfile,
    isReadOnly,
    addFinanceEntry,
    advanceFinanceStatus,
  } = useCsc();

  const [txType, setTxType] = useState<TransactionType>('DISBURSEMENT_EXPENSE');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [receiptUrl, setReceiptUrl] = useState('');

  const canView =
    currentProfile === 'EXEC_BOARD' || currentProfile === 'FINANCE_STAFF' || currentProfile === 'STEWARD';
  const canMutate =
    !isReadOnly && (currentProfile === 'EXEC_BOARD' || currentProfile === 'FINANCE_STAFF');
  const isExec = !isReadOnly && currentProfile === 'EXEC_BOARD';

  if (!canView) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 p-6 text-sm text-red-800 flex items-start gap-3">
        <ShieldAlert className="h-5 w-5 shrink-0 text-red-600 mt-0.5" />
        <div>
          <p className="font-semibold">Access Denied (RBAC Isolation)</p>
          <p className="mt-1">
            Your active profile ({currentProfile}) does not have read or write access to the Finance Ledger.
          </p>
        </div>
      </div>
    );
  }

  const termEntries = financeLedger.filter((f) => f.academic_term_id === activeTerm.id);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canMutate || !description.trim() || !amount) return;
    if (txType === 'DISBURSEMENT_EXPENSE' && !receiptUrl.trim()) return;

    addFinanceEntry({
      academic_term_id: activeTerm.id,
      transaction_type: txType,
      description: description.trim(),
      amount: Number(amount),
      receipt_url: receiptUrl.trim() || null,
      status: 'PENDING',
      semester: 1,
      student_number: null,
    });
    setDescription('');
    setAmount('');
    setReceiptUrl('');
  };

  const columns: Column<FinanceLedgerEntry>[] = [
    {
      key: 'type',
      label: 'Type',
      sortValue: (e) => e.transaction_type,
      render: (e) => <span className="font-mono text-xs text-slate-700">{e.transaction_type}</span>,
    },
    {
      key: 'description',
      label: 'Description',
      sortValue: (e) => e.description,
      render: (e) => <span className="text-slate-900">{e.description}</span>,
    },
    {
      key: 'amount',
      label: 'Amount',
      sortValue: (e) => e.amount,
      render: (e) => (
        <span className="font-mono font-semibold text-slate-900">
          PHP {e.amount.toLocaleString()}
        </span>
      ),
    },
    {
      key: 'receipt',
      label: 'Receipt',
      render: (e) =>
        e.receipt_url ? (
          <a
            href={e.receipt_url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-xs text-blue-600 hover:underline"
          >
            Receipt <ExternalLink className="h-3 w-3" />
          </a>
        ) : (
          <span className="text-xs text-slate-400">None</span>
        ),
    },
    {
      key: 'status',
      label: 'Status',
      sortValue: (e) => e.status,
      render: (e) => (
        <span
          className={`rounded px-2 py-0.5 font-mono text-[11px] font-semibold ${
            e.status === 'SETTLED'
              ? 'bg-emerald-100 text-emerald-800'
              : e.status === 'APPROVED'
              ? 'bg-blue-100 text-blue-800'
              : 'bg-amber-100 text-amber-800'
          }`}
        >
          {e.status}
        </span>
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (e) => (
        <div className="flex flex-wrap gap-2 text-xs">
          {isExec && e.status === 'PENDING' && (
            <button
              type="button"
              onClick={() => advanceFinanceStatus(e.id, 'APPROVED')}
              className="rounded bg-blue-600 px-2 py-1 font-semibold text-white hover:bg-blue-700"
            >
              Approve
            </button>
          )}
          {isExec && e.status === 'APPROVED' && (
            <button
              type="button"
              onClick={() => advanceFinanceStatus(e.id, 'SETTLED')}
              className="rounded bg-emerald-600 px-2 py-1 font-semibold text-white hover:bg-emerald-700"
            >
              Audit & Settle
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Finance & Dual-Gate Ledger</h1>
        <p className="text-sm text-slate-500">
          Disbursements require a receipt URL and dual verification (Treasurer/Exec approval + Auditor settlement).
        </p>
      </div>

      {canMutate && (
        <form onSubmit={handleSubmit} className="rounded-lg border border-slate-200 bg-white p-4 grid grid-cols-1 md:grid-cols-5 gap-3">
          <select
            value={txType}
            onChange={(e) => setTxType(e.target.value as TransactionType)}
            className="rounded-md border border-slate-300 px-2.5 py-1.5 text-xs font-medium"
          >
            <option value="DISBURSEMENT_EXPENSE">Disbursement Expense</option>
            <option value="SPONSORSHIP">Sponsorship</option>
            <option value="MEMBERSHIP_DUE">Membership Due</option>
          </select>
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Itemized description..."
            className="md:col-span-2 rounded-md border border-slate-300 px-3 py-1.5 text-xs"
            required
          />
          <input
            type="number"
            min="1"
            step="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="Amount (PHP)"
            className="rounded-md border border-slate-300 px-3 py-1.5 text-xs"
            required
          />
          <div className="flex gap-2">
            <input
              type="url"
              value={receiptUrl}
              onChange={(e) => setReceiptUrl(e.target.value)}
              placeholder={txType === 'DISBURSEMENT_EXPENSE' ? 'Receipt URL (Required)' : 'Receipt URL (Optional)'}
              required={txType === 'DISBURSEMENT_EXPENSE'}
              className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 shrink-0"
            >
              <Plus className="h-3.5 w-3.5" /> Log
            </button>
          </div>
        </form>
      )}

      <DataTable
        rows={termEntries}
        columns={columns}
        searchPlaceholder="Search ledger..."
        searchFilter={(e, q) =>
          e.description.toLowerCase().includes(q) ||
          e.transaction_type.toLowerCase().includes(q) ||
          e.status.toLowerCase().includes(q)
        }
      />
    </div>
  );
}
