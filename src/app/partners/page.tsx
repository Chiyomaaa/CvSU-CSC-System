'use client';

import React, { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';

interface PartnerRow {
  id: string;
  name: string;
  contact_person: string | null;
  contact_email: string | null;
  partnership_notes: string | null;
}

export default function PartnersPage() {
  const [rows, setRows] = useState<PartnerRow[]>([]);

  useEffect(() => {
    const supabase = createClient();
    if (!supabase) return;
    supabase
      .from('partner_organizations')
      .select('id, name, contact_person, contact_email, partnership_notes')
      .order('name')
      .then(({ data }) => {
        if (data) setRows(data as PartnerRow[]);
      });
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Partner Organizations</h1>
        <p className="text-sm text-slate-500">
          Cross-term External Affairs directory and industry liaisons.
        </p>
      </div>

      {rows.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500">
          No partner organizations recorded yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {rows.map((p) => (
            <div key={p.id} className="rounded-lg border border-slate-200 bg-white p-4 space-y-1">
              <h2 className="font-semibold text-slate-900">{p.name}</h2>
              {p.contact_person && (
                <p className="text-xs text-slate-600">
                  Contact: {p.contact_person} {p.contact_email ? `(${p.contact_email})` : ''}
                </p>
              )}
              {p.partnership_notes && <p className="text-xs text-slate-500">{p.partnership_notes}</p>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
