'use client';

import React, { useEffect, useState } from 'react';
import { BookOpen, ExternalLink } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

interface WikiPageRow {
  id: string;
  slug: string;
  title: string;
  content_markdown: string;
  google_drive_url: string | null;
}

export default function WikiPage() {
  const [pages, setPages] = useState<WikiPageRow[]>([]);

  useEffect(() => {
    const supabase = createClient();
    if (!supabase) return;
    supabase
      .from('wiki_pages')
      .select('id, slug, title, content_markdown, google_drive_url')
      .order('title')
      .then(({ data }) => {
        if (data) setPages(data as WikiPageRow[]);
      });
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Org Notes, Wiki & Templates</h1>
        <p className="text-sm text-slate-500">
          Link-first Google Workspace templates and operational playbooks for institutional continuity.
        </p>
      </div>

      {pages.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500">
          No wiki pages published yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {pages.map((page) => (
            <div key={page.id} className="rounded-lg border border-slate-200 bg-white p-4 flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <BookOpen className="h-5 w-5 text-slate-600 mt-0.5 shrink-0" />
                <div>
                  <h2 className="font-semibold text-sm text-slate-900">{page.title}</h2>
                  <p className="text-xs text-slate-500 mt-0.5 line-clamp-2">{page.content_markdown}</p>
                </div>
              </div>
              {page.google_drive_url && (
                <a
                  href={page.google_drive_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded border border-slate-200 px-2.5 py-1 text-xs font-medium text-blue-600 hover:bg-slate-50 shrink-0"
                >
                  Open <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
