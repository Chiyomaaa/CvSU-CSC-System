'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  FileText,
  Lock,
  Plus,
  Users,
  Vote,
  CheckSquare,
} from 'lucide-react';
import { toast } from 'sonner';
import { useCsc } from '@/components/csc-provider';
import { createClient } from '@/lib/supabase/client';
import type { MeetingMinute, MeetingType } from '@/lib/types';

type MotionStatus = 'CARRIED' | 'DEFEATED' | 'TABLED';

interface RollCallRow {
  id: string;
  meeting_minute_id: string;
  user_id: string | null;
  student_number: string | null;
  is_present: boolean;
}

interface MotionRow {
  id: string;
  meeting_minute_id: string;
  motion_text: string;
  moved_by_user_id: string;
  seconded_by_user_id: string;
  status: MotionStatus;
  created_at: string;
}

interface ActionItemRow {
  id: string;
  meeting_minute_id: string;
  description: string;
  assigned_to_user_id: string | null;
  due_date: string | null;
  linked_task_id: string | null;
  created_at: string;
}

const MEETING_TYPES: MeetingType[] = ['REGULAR', 'SPECIAL', 'EXECOM', 'GENERAL_ASSEMBLY'];
const MOTION_STATUSES: MotionStatus[] = ['CARRIED', 'DEFEATED', 'TABLED'];

export default function MinutesPage() {
  const { activeTerm, meetingMinutes, users, currentProfile, isReadOnly, lockMinute, refresh } =
    useCsc();
  const termMinutes = meetingMinutes.filter((m) => m.academic_term_id === activeTerm.id);
  const canEdit =
    !isReadOnly &&
    (currentProfile === 'EXEC_BOARD' ||
      currentProfile === 'SECRETARIAT' ||
      currentProfile === 'STEWARD');

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [creating, setCreating] = useState(false);
  const [formTitle, setFormTitle] = useState('');
  const [formType, setFormType] = useState<MeetingType>('REGULAR');
  const [formDate, setFormDate] = useState('');
  const [formLocation, setFormLocation] = useState('');
  const [formNotes, setFormNotes] = useState('');

  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [rollCalls, setRollCalls] = useState<Record<string, RollCallRow[]>>({});
  const [motions, setMotions] = useState<Record<string, MotionRow[]>>({});
  const [actionItems, setActionItems] = useState<Record<string, ActionItemRow[]>>({});

  // Roll call add state
  const [rollUserId, setRollUserId] = useState('');
  const [rollStudentNumber, setRollStudentNumber] = useState('');
  const [rollPresent, setRollPresent] = useState(true);

  // Motion add state
  const [motionText, setMotionText] = useState('');
  const [motionMovedBy, setMotionMovedBy] = useState('');
  const [motionSecondedBy, setMotionSecondedBy] = useState('');
  const [motionStatus, setMotionStatus] = useState<MotionStatus>('CARRIED');

  // Action item add state
  const [itemDesc, setItemDesc] = useState('');
  const [itemAssignee, setItemAssignee] = useState('');
  const [itemDueDate, setItemDueDate] = useState('');

  // Draft notes edit state
  const [editingNotesId, setEditingNotesId] = useState<string | null>(null);
  const [draftNotes, setDraftNotes] = useState('');

  const userMap = React.useMemo(() => {
    const map = new Map<string, string>();
    for (const u of users) {
      map.set(u.id, `${u.first_name} ${u.last_name}`.trim() || u.email || u.id);
    }
    return map;
  }, [users]);

  const loadMinuteDetails = useCallback(async (minuteId: string) => {
    setDetailsLoading(true);
    try {
      const supabase = createClient();
      if (!supabase) return;
      const [rcRes, mRes, aiRes] = await Promise.all([
        supabase
          .from('meeting_roll_call')
          .select('id, meeting_minute_id, user_id, student_number, is_present')
          .eq('meeting_minute_id', minuteId),
        supabase
          .from('meeting_motions')
          .select(
            'id, meeting_minute_id, motion_text, moved_by_user_id, seconded_by_user_id, status, created_at'
          )
          .eq('meeting_minute_id', minuteId)
          .order('created_at', { ascending: true }),
        supabase
          .from('meeting_action_items')
          .select(
            'id, meeting_minute_id, description, assigned_to_user_id, due_date, linked_task_id, created_at'
          )
          .eq('meeting_minute_id', minuteId)
          .order('created_at', { ascending: true }),
      ]);

      if (rcRes.error) toast.error(rcRes.error.message);
      if (mRes.error) toast.error(mRes.error.message);
      if (aiRes.error) toast.error(aiRes.error.message);

      setRollCalls((prev) => ({ ...prev, [minuteId]: (rcRes.data ?? []) as RollCallRow[] }));
      setMotions((prev) => ({ ...prev, [minuteId]: (mRes.data ?? []) as MotionRow[] }));
      setActionItems((prev) => ({ ...prev, [minuteId]: (aiRes.data ?? []) as ActionItemRow[] }));
    } finally {
      setDetailsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!expandedId) return;
    const timer = window.setTimeout(() => {
      void loadMinuteDetails(expandedId);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [expandedId, loadMinuteDetails]);

  const handleCreateMinute = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim() || !formDate || !formLocation.trim()) {
      toast.error('Title, date/time, and location are required.');
      return;
    }
    setCreating(true);
    try {
      const supabase = createClient();
      if (!supabase) {
        toast.error('Database client unavailable.');
        return;
      }
      const { error } = await supabase.from('meeting_minutes').insert({
        academic_term_id: activeTerm.id,
        meeting_type: formType,
        session_title: formTitle.trim(),
        meeting_date: new Date(formDate).toISOString(),
        location: formLocation.trim(),
        content_notes: formNotes.trim() || 'No agenda notes recorded yet.',
        quorum_achieved: false,
        status: 'DRAFT',
      });
      if (error) {
        toast.error(error.message);
        return;
      }
      toast.success('Meeting minute draft created.');
      setFormTitle('');
      setFormDate('');
      setFormLocation('');
      setFormNotes('');
      setShowCreateForm(false);
      await refresh();
    } finally {
      setCreating(false);
    }
  };

  const handleSaveNotes = async (minute: MeetingMinute) => {
    const supabase = createClient();
    if (!supabase) return;
    const { error } = await supabase
      .from('meeting_minutes')
      .update({ content_notes: draftNotes.trim() })
      .eq('id', minute.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success('Notes updated.');
    setEditingNotesId(null);
    await refresh();
  };

  const handleAddRollCall = async (minute: MeetingMinute) => {
    if (!rollUserId && !rollStudentNumber.trim()) {
      toast.error('Select an officer or enter a member student number.');
      return;
    }
    const supabase = createClient();
    if (!supabase) return;
    const payload =
      minute.meeting_type === 'GENERAL_ASSEMBLY' && rollStudentNumber.trim()
        ? {
            meeting_minute_id: minute.id,
            student_number: rollStudentNumber.trim(),
            user_id: null,
            is_present: rollPresent,
          }
        : {
            meeting_minute_id: minute.id,
            user_id: rollUserId || null,
            student_number: rollStudentNumber.trim() || null,
            is_present: rollPresent,
          };

    const { error } = await supabase.from('meeting_roll_call').insert(payload);
    if (error) {
      toast.error(error.message);
      return;
    }
    setRollUserId('');
    setRollStudentNumber('');
    await loadMinuteDetails(minute.id);

    const updated = [...(rollCalls[minute.id] ?? []), { is_present: rollPresent }];
    const presentCount = updated.filter((r) => r.is_present).length;
    const quorum = updated.length > 0 && presentCount > updated.length / 2;
    if (quorum !== minute.quorum_achieved) {
      await supabase
        .from('meeting_minutes')
        .update({ quorum_achieved: quorum })
        .eq('id', minute.id);
      await refresh();
    }
  };

  const handleToggleRollCall = async (minute: MeetingMinute, row: RollCallRow) => {
    const supabase = createClient();
    if (!supabase) return;
    const { error } = await supabase
      .from('meeting_roll_call')
      .update({ is_present: !row.is_present })
      .eq('id', row.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    const updated = (rollCalls[minute.id] ?? []).map((r) =>
      r.id === row.id ? { ...r, is_present: !row.is_present } : r
    );
    setRollCalls((prev) => ({ ...prev, [minute.id]: updated }));
    const presentCount = updated.filter((r) => r.is_present).length;
    const quorum = updated.length > 0 && presentCount > updated.length / 2;
    if (quorum !== minute.quorum_achieved) {
      await supabase
        .from('meeting_minutes')
        .update({ quorum_achieved: quorum })
        .eq('id', minute.id);
      await refresh();
    }
  };

  const handleAddMotion = async (minuteId: string) => {
    if (!motionText.trim() || !motionMovedBy || !motionSecondedBy) {
      toast.error('Motion text, mover, and seconder are required.');
      return;
    }
    const supabase = createClient();
    if (!supabase) return;
    const { error } = await supabase.from('meeting_motions').insert({
      meeting_minute_id: minuteId,
      motion_text: motionText.trim(),
      moved_by_user_id: motionMovedBy,
      seconded_by_user_id: motionSecondedBy,
      status: motionStatus,
    });
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success('Motion recorded.');
    setMotionText('');
    setMotionMovedBy('');
    setMotionSecondedBy('');
    await loadMinuteDetails(minuteId);
  };

  const handleAddActionItem = async (minuteId: string) => {
    if (!itemDesc.trim()) {
      toast.error('Action item description is required.');
      return;
    }
    const supabase = createClient();
    if (!supabase) return;
    const { error } = await supabase.from('meeting_action_items').insert({
      meeting_minute_id: minuteId,
      description: itemDesc.trim(),
      assigned_to_user_id: itemAssignee || null,
      due_date: itemDueDate || null,
    });
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success('Action item added.');
    setItemDesc('');
    setItemAssignee('');
    setItemDueDate('');
    await loadMinuteDetails(minuteId);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Minutes & Resolutions
          </h1>
          <p className="text-sm text-slate-500">
            Create draft meetings, record roll calls, motions, and action items, then lock finalized
            records.
          </p>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={() => setShowCreateForm((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900"
          >
            <Plus className="h-3.5 w-3.5" />
            {showCreateForm ? 'Cancel' : 'New Meeting Minute'}
          </button>
        )}
      </div>

      {showCreateForm && canEdit && (
        <form
          onSubmit={handleCreateMinute}
          className="rounded-lg border border-slate-200 bg-white p-5 space-y-4 dark:border-slate-800 dark:bg-slate-900"
        >
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Create Meeting Minute Draft
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Session Title
              </label>
              <input
                type="text"
                required
                value={formTitle}
                onChange={(e) => setFormTitle(e.target.value)}
                placeholder="e.g., 1st Regular Officer Meeting"
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Meeting Type
              </label>
              <select
                value={formType}
                onChange={(e) => setFormType(e.target.value as MeetingType)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              >
                {MEETING_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t.replace('_', ' ')}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Date & Time
              </label>
              <input
                type="datetime-local"
                required
                value={formDate}
                onChange={(e) => setFormDate(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Location
              </label>
              <input
                type="text"
                required
                value={formLocation}
                onChange={(e) => setFormLocation(e.target.value)}
                placeholder="e.g., DCS Conference Room / Zoom"
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Agenda / Notes
            </label>
            <textarea
              rows={3}
              value={formNotes}
              onChange={(e) => setFormNotes(e.target.value)}
              placeholder="Outline agenda items, discussion summary, and resolutions..."
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
              className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={creating}
              className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {creating ? 'Creating...' : 'Save Draft'}
            </button>
          </div>
        </form>
      )}

      {termMinutes.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-300 bg-white p-10 text-center dark:border-slate-700 dark:bg-slate-900">
          <FileText className="mx-auto h-8 w-8 text-slate-400" />
          <h3 className="mt-3 text-sm font-semibold text-slate-900 dark:text-slate-100">
            No meeting minutes yet
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            There are no minutes recorded for {activeTerm.name}.
            {canEdit ? ' Create a draft meeting minute to get started.' : ''}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {termMinutes.map((m) => {
            const isExpanded = expandedId === m.id;
            const rcList = rollCalls[m.id] ?? [];
            const motionList = motions[m.id] ?? [];
            const itemList = actionItems[m.id] ?? [];
            const presentCount = rcList.filter((r) => r.is_present).length;
            const isDraft = m.status === 'DRAFT';

            return (
              <div
                key={m.id}
                className="rounded-lg border border-slate-200 bg-white p-5 space-y-3 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                        {m.meeting_type}
                      </span>
                      <h2 className="font-semibold text-slate-900 dark:text-slate-100">
                        {m.session_title}
                      </h2>
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      {new Date(m.meeting_date).toLocaleString()} • {m.location} • Quorum:{' '}
                      {m.quorum_achieved ? 'Achieved' : 'Not Achieved'}
                      {rcList.length > 0 ? ` (${presentCount}/${rcList.length} present)` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded px-2 py-0.5 font-mono text-xs font-semibold ${
                        m.status === 'LOCKED'
                          ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {m.status}
                    </span>
                    {isDraft && canEdit && (
                      <button
                        type="button"
                        onClick={() => lockMinute(m.id)}
                        className="inline-flex items-center gap-1 rounded bg-slate-900 px-2.5 py-1 text-xs font-semibold text-white hover:bg-slate-800"
                      >
                        <Lock className="h-3 w-3" /> Lock Record
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setExpandedId(isExpanded ? null : m.id)}
                      className="inline-flex items-center gap-1 rounded border border-slate-200 px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                    >
                      {isExpanded ? (
                        <>
                          <ChevronUp className="h-3.5 w-3.5" /> Hide
                        </>
                      ) : (
                        <>
                          <ChevronDown className="h-3.5 w-3.5" /> Details
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {editingNotesId === m.id ? (
                  <div className="space-y-2">
                    <textarea
                      rows={4}
                      value={draftNotes}
                      onChange={(e) => setDraftNotes(e.target.value)}
                      className="w-full rounded-md border border-slate-300 p-2.5 text-sm dark:border-slate-700 dark:bg-slate-950"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => handleSaveNotes(m)}
                        className="rounded bg-slate-900 px-2.5 py-1 text-xs font-semibold text-white"
                      >
                        Save Notes
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingNotesId(null)}
                        className="rounded border border-slate-300 px-2.5 py-1 text-xs"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-md bg-slate-50 p-3 text-sm text-slate-700 border border-slate-100 flex justify-between gap-2 dark:bg-slate-950 dark:border-slate-800 dark:text-slate-300">
                    <p className="whitespace-pre-wrap">{m.content_notes}</p>
                    {isDraft && canEdit && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingNotesId(m.id);
                          setDraftNotes(m.content_notes);
                        }}
                        className="shrink-0 text-xs font-medium text-slate-500 hover:text-slate-900"
                      >
                        Edit
                      </button>
                    )}
                  </div>
                )}

                {isExpanded && (
                  <div className="border-t border-slate-200 pt-4 space-y-6 dark:border-slate-800">
                    {detailsLoading ? (
                      <p className="text-xs text-slate-500">Loading roll call, motions, and action items...</p>
                    ) : (
                      <>
                        {/* Roll Call */}
                        <section className="space-y-2">
                          <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                            <Users className="h-3.5 w-3.5" /> Roll Call ({presentCount}/{rcList.length})
                          </h3>
                          {rcList.length === 0 ? (
                            <p className="text-xs text-slate-500">No roll call entries yet.</p>
                          ) : (
                            <div className="flex flex-wrap gap-2">
                              {rcList.map((rc) => {
                                const label = rc.user_id
                                  ? userMap.get(rc.user_id) ?? rc.user_id
                                  : `Member ${rc.student_number}`;
                                return (
                                  <button
                                    key={rc.id}
                                    type="button"
                                    disabled={!isDraft || !canEdit}
                                    onClick={() => handleToggleRollCall(m, rc)}
                                    className={`rounded-full px-2.5 py-1 text-xs font-medium border ${
                                      rc.is_present
                                        ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                                        : 'border-slate-200 bg-slate-50 text-slate-500'
                                    } disabled:cursor-default`}
                                  >
                                    {label}: {rc.is_present ? 'Present' : 'Absent'}
                                  </button>
                                );
                              })}
                            </div>
                          )}
                          {isDraft && canEdit && (
                            <div className="flex flex-wrap items-center gap-2 pt-1">
                              <select
                                value={rollUserId}
                                onChange={(e) => setRollUserId(e.target.value)}
                                className="rounded border border-slate-300 px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-950"
                              >
                                <option value="">Select officer...</option>
                                {users.map((u) => (
                                  <option key={u.id} value={u.id}>
                                    {`${u.first_name} ${u.last_name}`.trim() || u.email}
                                  </option>
                                ))}
                              </select>
                              {m.meeting_type === 'GENERAL_ASSEMBLY' && (
                                <input
                                  type="text"
                                  value={rollStudentNumber}
                                  onChange={(e) => setRollStudentNumber(e.target.value)}
                                  placeholder="Or student number"
                                  className="rounded border border-slate-300 px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-950"
                                />
                              )}
                              <label className="inline-flex items-center gap-1 text-xs">
                                <input
                                  type="checkbox"
                                  checked={rollPresent}
                                  onChange={(e) => setRollPresent(e.target.checked)}
                                />
                                Present
                              </label>
                              <button
                                type="button"
                                onClick={() => handleAddRollCall(m)}
                                className="rounded bg-slate-900 px-2.5 py-1 text-xs font-semibold text-white"
                              >
                                Add
                              </button>
                            </div>
                          )}
                        </section>

                        {/* Motions */}
                        <section className="space-y-2">
                          <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                            <Vote className="h-3.5 w-3.5" /> Motions ({motionList.length})
                          </h3>
                          {motionList.length === 0 ? (
                            <p className="text-xs text-slate-500">No motions recorded.</p>
                          ) : (
                            <ul className="space-y-2">
                              {motionList.map((mo) => (
                                <li
                                  key={mo.id}
                                  className="rounded border border-slate-200 p-2.5 text-xs dark:border-slate-800"
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="font-medium text-slate-900 dark:text-slate-100">
                                      {mo.motion_text}
                                    </span>
                                    <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold dark:bg-slate-800">
                                      {mo.status}
                                    </span>
                                  </div>
                                  <p className="mt-1 text-slate-500">
                                    Moved by {userMap.get(mo.moved_by_user_id) ?? mo.moved_by_user_id}{' '}
                                    • Seconded by{' '}
                                    {userMap.get(mo.seconded_by_user_id) ?? mo.seconded_by_user_id}
                                  </p>
                                </li>
                              ))}
                            </ul>
                          )}
                          {isDraft && canEdit && (
                            <div className="grid grid-cols-1 gap-2 sm:grid-cols-4 pt-1">
                              <input
                                type="text"
                                value={motionText}
                                onChange={(e) => setMotionText(e.target.value)}
                                placeholder="Motion text"
                                className="sm:col-span-2 rounded border border-slate-300 px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-950"
                              />
                              <select
                                value={motionMovedBy}
                                onChange={(e) => setMotionMovedBy(e.target.value)}
                                className="rounded border border-slate-300 px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-950"
                              >
                                <option value="">Moved by...</option>
                                {users.map((u) => (
                                  <option key={u.id} value={u.id}>
                                    {`${u.first_name} ${u.last_name}`.trim() || u.email}
                                  </option>
                                ))}
                              </select>
                              <select
                                value={motionSecondedBy}
                                onChange={(e) => setMotionSecondedBy(e.target.value)}
                                className="rounded border border-slate-300 px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-950"
                              >
                                <option value="">Seconded by...</option>
                                {users.map((u) => (
                                  <option key={u.id} value={u.id}>
                                    {`${u.first_name} ${u.last_name}`.trim() || u.email}
                                  </option>
                                ))}
                              </select>
                              <select
                                value={motionStatus}
                                onChange={(e) => setMotionStatus(e.target.value as MotionStatus)}
                                className="rounded border border-slate-300 px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-950"
                              >
                                {MOTION_STATUSES.map((s) => (
                                  <option key={s} value={s}>
                                    {s}
                                  </option>
                                ))}
                              </select>
                              <button
                                type="button"
                                onClick={() => handleAddMotion(m.id)}
                                className="rounded bg-slate-900 px-2.5 py-1 text-xs font-semibold text-white"
                              >
                                Add Motion
                              </button>
                            </div>
                          )}
                        </section>

                        {/* Action Items */}
                        <section className="space-y-2">
                          <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                            <CheckSquare className="h-3.5 w-3.5" /> Action Items ({itemList.length})
                          </h3>
                          {itemList.length === 0 ? (
                            <p className="text-xs text-slate-500">No action items recorded.</p>
                          ) : (
                            <ul className="space-y-1.5">
                              {itemList.map((ai) => (
                                <li
                                  key={ai.id}
                                  className="flex flex-wrap items-center justify-between gap-2 rounded border border-slate-200 px-2.5 py-1.5 text-xs dark:border-slate-800"
                                >
                                  <span>{ai.description}</span>
                                  <span className="text-slate-500">
                                    {ai.assigned_to_user_id
                                      ? userMap.get(ai.assigned_to_user_id) ?? 'Assigned'
                                      : 'Unassigned'}
                                    {ai.due_date ? ` • Due ${ai.due_date}` : ''}
                                  </span>
                                </li>
                              ))}
                            </ul>
                          )}
                          {isDraft && canEdit && (
                            <div className="flex flex-wrap items-center gap-2 pt-1">
                              <input
                                type="text"
                                value={itemDesc}
                                onChange={(e) => setItemDesc(e.target.value)}
                                placeholder="Action item description"
                                className="min-w-[200px] flex-1 rounded border border-slate-300 px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-950"
                              />
                              <select
                                value={itemAssignee}
                                onChange={(e) => setItemAssignee(e.target.value)}
                                className="rounded border border-slate-300 px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-950"
                              >
                                <option value="">Assignee (optional)</option>
                                {users.map((u) => (
                                  <option key={u.id} value={u.id}>
                                    {`${u.first_name} ${u.last_name}`.trim() || u.email}
                                  </option>
                                ))}
                              </select>
                              <input
                                type="date"
                                value={itemDueDate}
                                onChange={(e) => setItemDueDate(e.target.value)}
                                className="rounded border border-slate-300 px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-950"
                              />
                              <button
                                type="button"
                                onClick={() => handleAddActionItem(m.id)}
                                className="rounded bg-slate-900 px-2.5 py-1 text-xs font-semibold text-white"
                              >
                                Add Item
                              </button>
                            </div>
                          )}
                        </section>
                      </>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
