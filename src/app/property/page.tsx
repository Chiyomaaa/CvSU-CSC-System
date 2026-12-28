'use client';

import React, { useState } from 'react';
import { PackageCheck, RotateCcw } from 'lucide-react';
import { useCsc } from '@/components/csc-provider';
import { DataTable, type Column } from '@/components/data-table';
import type { OrgAsset } from '@/lib/types';

export default function PropertyPage() {
  const { orgAssets, custodyLogs, users, events, currentProfile, isReadOnly, checkoutAsset, returnAsset } = useCsc();
  const [selectedAssetId, setSelectedAssetId] = useState(
    orgAssets.find((a) => a.current_status === 'AVAILABLE')?.id ?? ''
  );
  const [borrowerId, setBorrowerId] = useState(users[0]?.id ?? '');
  const [conditionOut, setConditionOut] = useState('Good working condition');

  const canManage =
    !isReadOnly && (currentProfile === 'EXEC_BOARD' || currentProfile === 'FINANCE_STAFF');

  const handleCheckout = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage || !selectedAssetId) return;
    checkoutAsset(
      selectedAssetId,
      borrowerId,
      events[0]?.id ?? null,
      new Date(Date.now() + 86400000 * 3).toISOString(),
      conditionOut
    );
  };

  const assetColumns: Column<OrgAsset>[] = [
    {
      key: 'asset_tag',
      label: 'Asset Tag',
      sortValue: (a) => a.asset_tag,
      render: (a) => <span className="font-mono text-xs text-slate-700">{a.asset_tag}</span>,
    },
    {
      key: 'name',
      label: 'Item Name',
      sortValue: (a) => a.name,
      render: (a) => <span className="font-medium text-slate-900">{a.name}</span>,
    },
    {
      key: 'category',
      label: 'Category',
      sortValue: (a) => a.category,
      render: (a) => <span className="text-slate-600">{a.category}</span>,
    },
    {
      key: 'status',
      label: 'Status',
      sortValue: (a) => a.current_status,
      render: (a) => (
        <span
          className={`rounded px-2 py-0.5 font-mono text-[11px] font-semibold ${
            a.current_status === 'AVAILABLE'
              ? 'bg-emerald-100 text-emerald-800'
              : a.current_status === 'CHECKED_OUT'
              ? 'bg-amber-100 text-amber-800'
              : 'bg-red-100 text-red-800'
          }`}
        >
          {a.current_status}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Property Management & Asset Custody</h1>
        <p className="text-sm text-slate-500">
          Serialized tracking of CSC hardware, cameras, and cables with verified checkout/return logs.
        </p>
      </div>

      {canManage && (
        <form onSubmit={handleCheckout} className="rounded-lg border border-slate-200 bg-white p-4 flex flex-wrap items-center gap-3">
          <select
            value={selectedAssetId}
            onChange={(e) => setSelectedAssetId(e.target.value)}
            className="rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
          >
            <option value="">Select AVAILABLE asset...</option>
            {orgAssets
              .filter((a) => a.current_status === 'AVAILABLE')
              .map((a) => (
                <option key={a.id} value={a.id}>
                  {a.asset_tag} — {a.name}
                </option>
              ))}
          </select>
          <select
            value={borrowerId}
            onChange={(e) => setBorrowerId(e.target.value)}
            className="rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
          >
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.first_name} {u.last_name}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={conditionOut}
            onChange={(e) => setConditionOut(e.target.value)}
            placeholder="Check-out condition..."
            className="flex-1 min-w-48 rounded-md border border-slate-300 px-3 py-1.5 text-xs"
          />
          <button
            type="submit"
            disabled={!selectedAssetId}
            className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            <PackageCheck className="h-3.5 w-3.5" /> Check Out Asset
          </button>
        </form>
      )}

      {/* Asset Registry */}
      <DataTable
        rows={orgAssets}
        columns={assetColumns}
        searchPlaceholder="Search assets..."
        searchFilter={(a, q) =>
          a.asset_tag.toLowerCase().includes(q) ||
          a.name.toLowerCase().includes(q) ||
          a.category.toLowerCase().includes(q) ||
          a.current_status.toLowerCase().includes(q)
        }
      />

      {/* Custody Logs */}
      <div className="space-y-3">
        <h2 className="text-lg font-semibold text-slate-900">Custody Logbook</h2>
        <div className="rounded-lg border border-slate-200 bg-white divide-y divide-slate-100">
          {custodyLogs.map((log) => {
            const asset = orgAssets.find((a) => a.id === log.asset_id);
            const borrower = users.find((u) => u.id === log.borrower_user_id);
            return (
              <div key={log.id} className="p-4 flex flex-wrap items-center justify-between gap-3 text-sm">
                <div>
                  <p className="font-semibold text-slate-900">
                    {asset?.asset_tag} — {asset?.name}
                  </p>
                  <p className="text-xs text-slate-500">
                    Borrower: {borrower?.first_name} {borrower?.last_name} • Out: {log.condition_out}
                  </p>
                </div>
                {log.returned_at ? (
                  <span className="rounded bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-800">
                    Returned ({log.condition_in})
                  </span>
                ) : (
                  canManage && (
                    <button
                      type="button"
                      onClick={() => returnAsset(log.id, 'Returned intact')}
                      className="inline-flex items-center gap-1 rounded bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                    >
                      <RotateCcw className="h-3.5 w-3.5" /> Verify Return
                    </button>
                  )
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
