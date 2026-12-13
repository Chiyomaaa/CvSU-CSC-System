'use client';

import React from 'react';
import { BookOpen, ExternalLink } from 'lucide-react';

const TEMPLATES = [
  {
    title: 'Activity Proposal Template (CSC-PROP)',
    version: 'v2.4',
    type: 'ACTIVITY_PROPOSAL',
    url: 'https://docs.google.com/document/d/csc-template-prop',
  },
  {
    title: 'Official Excuse Letter Template (CSC-EXC)',
    version: 'v1.8',
    type: 'EXCUSE_LETTER',
    url: 'https://docs.google.com/document/d/csc-template-exc',
  },
  {
    title: 'Execom Resolution Template (CSC-RES)',
    version: 'v2.0',
    type: 'RESOLUTION',
    url: 'https://docs.google.com/document/d/csc-template-res',
  },
  {
    title: 'CSC Brand & Pubmat Design Manual',
    version: 'AY2627',
    type: 'PLAYBOOK',
    url: 'https://drive.google.com/drive/folders/csc-brand-kit',
  },
];

export default function WikiPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Org Notes, Wiki & Templates</h1>
        <p className="text-sm text-slate-500">
          Link-first Google Workspace templates and operational playbooks for institutional continuity.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {TEMPLATES.map((tpl) => (
          <div key={tpl.title} className="rounded-lg border border-slate-200 bg-white p-4 flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <BookOpen className="h-5 w-5 text-slate-600 mt-0.5 shrink-0" />
              <div>
                <h2 className="font-semibold text-sm text-slate-900">{tpl.title}</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {tpl.type} • Version {tpl.version}
                </p>
              </div>
            </div>
            <a
              href={tpl.url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded border border-slate-200 px-2.5 py-1 text-xs font-medium text-blue-600 hover:bg-slate-50"
            >
              Open <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        ))}
      </div>
    </div>
  );
}
