'use client';

import React, { useEffect, useState } from 'react';
import { Pin, Plus } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useCsc } from '@/components/csc-provider';

interface BulletinRow {
  id: string;
  title: string;
  body: string;
  is_pinned: boolean;
  created_at: string;
}

export default function BulletinsPage() {
  const { activeTerm, currentUser, currentProfile, isReadOnly } = useCsc();
  const [rows, setRows] = useState<BulletinRow[]>([]);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [isPinned, setIsPinned] = useState(false);

  const canPost =
    !isReadOnly && (currentProfile === 'EXEC_BOARD' || currentProfile === 'SECRETARIAT');

  useEffect(() => {
    const supabase = createClient();
    if (!supabase || !activeTerm.id) return;
    supabase
      .from('bulletins')
      .select('id, title, body, is_pinned, created_at')
      .eq('academic_term_id', activeTerm.id)
      .order('is_pinned', { ascending: false })
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        if (data) setRows(data as BulletinRow[]);
      });
  }, [activeTerm.id]);

  const handlePost = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = createClient();
    if (!supabase || !title.trim() || !body.trim()) return;
    await supabase.from('bulletins').insert({
      academic_term_id: activeTerm.id,
      title: title.trim(),
      body: body.trim(),
      is_pinned: isPinned,
      author_user_id: currentUser.id,
    });
    setTitle('');
    setBody('');
    setIsPinned(false);
    const { data } = await supabase
      .from('bulletins')
      .select('id, title, body, is_pinned, created_at')
      .eq('academic_term_id', activeTerm.id)
      .order('is_pinned', { ascending: false })
      .order('created_at', { ascending: false });
    if (data) setRows(data as BulletinRow[]);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Bulletins & Announcements</h1>
        <p className="text-sm text-slate-500">Official term announcements for {activeTerm.name}.</p>
      </div>

      {canPost && (
        <form onSubmit={handlePost} className="rounded-lg border border-slate-200 bg-white p-4 space-y-3">
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Announcement title..."
            className="w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-black"
          />
          <textarea
            required
            rows={3}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Announcement details..."
            className="w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-black"
          />
          <div className="flex items-center justify-between">
            <label className="flex items-center gap-2 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={isPinned}
                onChange={(e) => setIsPinned(e.target.checked)}
              />
              Pin announcement
            </label>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
            >
              <Plus className="h-3.5 w-3.5" /> Post Bulletin
            </button>
          </div>
        </form>
      )}

      <div className="space-y-3">
        {rows.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500">
            No bulletins posted for {activeTerm.name}.
          </div>
        ) : (
          rows.map((b) => (
            <div key={b.id} className="rounded-lg border border-slate-200 bg-white p-4 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-semibold text-slate-900 flex items-center gap-1.5">
                  {b.is_pinned && <Pin className="h-3.5 w-3.5 text-amber-600" />}
                  {b.title}
                </h2>
                <span className="text-xs text-slate-400">
                  {new Date(b.created_at).toLocaleDateString()}
                </span>
              </div>
              <p className="text-sm text-slate-700 whitespace-pre-wrap">{b.body}</p>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
