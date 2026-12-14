'use server';

import 'server-only';
import crypto from 'crypto';
import { createClient as createAdminClient } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/server';
import { PermissionProfile, PositionType } from '@/lib/types';

export interface AddOfficerInput {
  student_number: string;
  first_name: string;
  last_name: string;
  email: string;
  email_kind: 'school' | 'personal';
  position: PositionType;
  profile: PermissionProfile;
  committee_id: string | null;
  is_steward: boolean;
}

export async function addOfficerAction(input: AddOfficerInput): Promise<{
  ok: boolean;
  error?: string;
  tempPassword?: string;
  email?: string;
}> {
  const supabase = await createClient();
  const {
    data: { user: authUser },
  } = await supabase.auth.getUser();

  if (!authUser) {
    return { ok: false, error: 'Unauthorized.' };
  }

  const { data: caller } = await supabase
    .from('users')
    .select('id, is_steward, is_active, must_change_password')
    .eq('supabase_auth_id', authUser.id)
    .maybeSingle();

  if (!caller || !caller.is_active) {
    return { ok: false, error: 'Unauthorized.' };
  }
  if (caller.must_change_password) {
    return { ok: false, error: 'You must change your temporary password before performing admin actions.' };
  }

  if ((input.profile === 'EXEC_BOARD' || input.is_steward) && !caller.is_steward) {
    return { ok: false, error: 'Only System Stewards can grant EXEC_BOARD or steward status.' };
  }

  const EXEC_POSITIONS: PositionType[] = ['PRESIDENT', 'VP_INTERNAL', 'VP_EXTERNAL', 'SECRETARY', 'TREASURER', 'AUDITOR'];
  if (input.profile === 'EXEC_BOARD' && !EXEC_POSITIONS.includes(input.position)) {
    return { ok: false, error: 'Invalid position for EXEC_BOARD profile.' };
  }
  if (!/^[A-Za-z0-9-]+$/.test(input.student_number.trim())) {
    return { ok: false, error: 'Invalid student_number format.' };
  }

  const { data: activeTerm } = await supabase
    .from('academic_terms')
    .select('id')
    .eq('is_active', true)
    .maybeSingle();

  if (!activeTerm) {
    return { ok: false, error: 'No active academic term found.' };
  }

  if (!caller.is_steward) {
    const { data: execRole } = await supabase
      .from('term_role_assignments')
      .select('id')
      .eq('academic_term_id', activeTerm.id)
      .eq('user_id', caller.id)
      .eq('profile', 'EXEC_BOARD')
      .maybeSingle();

    if (!execRole) {
      return { ok: false, error: 'Only EXEC_BOARD or System Stewards can add officers.' };
    }
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    return { ok: false, error: 'SUPABASE_SERVICE_ROLE_KEY is not configured on the server.' };
  }

  const admin = createAdminClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const normalizedEmail = input.email.trim().toLowerCase();
  const tempPassword = crypto.randomBytes(12).toString('base64url');

  // 1. Create Supabase Auth account
  const { data: createdAuth, error: authErr } = await admin.auth.admin.createUser({
    email: normalizedEmail,
    password: tempPassword,
    email_confirm: true,
  });

  if (authErr || !createdAuth.user) {
    return { ok: false, error: authErr?.message ?? 'Failed to create auth user.' };
  }

  // 2. Insert public.users
  const { data: newUser, error: userErr } = await admin
    .from('users')
    .insert({
      supabase_auth_id: createdAuth.user.id,
      student_number: input.student_number.trim(),
      first_name: input.first_name.trim(),
      last_name: input.last_name.trim(),
      email: normalizedEmail,
      is_steward: input.is_steward,
      is_active: true,
      must_change_password: true,
    })
    .select('id')
    .single();

  if (userErr || !newUser) {
    await admin.auth.admin.deleteUser(createdAuth.user.id);
    return { ok: false, error: userErr?.message ?? 'Failed to insert users row.' };
  }

  // 3. Insert public.user_emails
  const { error: emailErr } = await admin.from('user_emails').insert({
    user_id: newUser.id,
    email: normalizedEmail,
    kind: input.email_kind,
    created_by: caller.id,
  });

  if (emailErr) {
    await admin.from('users').delete().eq('id', newUser.id);
    await admin.auth.admin.deleteUser(createdAuth.user.id);
    return { ok: false, error: emailErr.message };
  }

  // 4. Insert public.term_role_assignments for active term
  const { error: roleErr } = await admin.from('term_role_assignments').insert({
    academic_term_id: activeTerm.id,
    user_id: newUser.id,
    committee_id: input.committee_id || null,
    position: input.position,
    profile: input.profile,
  });

  if (roleErr) {
    await admin.from('users').delete().eq('id', newUser.id);
    await admin.auth.admin.deleteUser(createdAuth.user.id);
    return { ok: false, error: roleErr.message };
  }

  return { ok: true, tempPassword, email: normalizedEmail };
}
