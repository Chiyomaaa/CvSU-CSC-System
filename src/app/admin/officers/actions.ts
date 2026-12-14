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

const EXEC_POSITIONS: PositionType[] = [
  'PRESIDENT',
  'VP_INTERNAL',
  'VP_EXTERNAL',
  'SECRETARY',
  'TREASURER',
  'AUDITOR',
];

async function verifyAdminCaller() {
  const supabase = await createClient();
  const {
    data: { user: authUser },
  } = await supabase.auth.getUser();

  if (!authUser) {
    return { error: 'Unauthorized.' as const };
  }

  const { data: caller } = await supabase
    .from('users')
    .select('id, is_steward, is_active, must_change_password')
    .eq('supabase_auth_id', authUser.id)
    .maybeSingle();

  if (!caller || !caller.is_active) {
    return { error: 'Unauthorized.' as const };
  }
  if (caller.must_change_password) {
    return { error: 'You must change your temporary password before performing admin actions.' as const };
  }

  const { data: activeTerm } = await supabase
    .from('academic_terms')
    .select('id')
    .eq('is_active', true)
    .maybeSingle();

  if (!activeTerm) {
    return { error: 'No active academic term found.' as const };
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
      return { error: 'Only EXEC_BOARD or System Stewards can manage officers.' as const };
    }
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    return { error: 'SUPABASE_SERVICE_ROLE_KEY is not configured on the server.' as const };
  }

  const admin = createAdminClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  return { caller, activeTerm, admin };
}

export async function addOfficerAction(input: AddOfficerInput): Promise<{
  ok: boolean;
  error?: string;
  tempPassword?: string;
  email?: string;
}> {
  const ctx = await verifyAdminCaller();
  if ('error' in ctx) {
    return { ok: false, error: ctx.error };
  }
  const { caller, activeTerm, admin } = ctx;

  if ((input.profile === 'EXEC_BOARD' || input.is_steward) && !caller.is_steward) {
    return { ok: false, error: 'Only System Stewards can grant EXEC_BOARD or steward status.' };
  }
  if (input.profile === 'EXEC_BOARD' && !EXEC_POSITIONS.includes(input.position)) {
    return { ok: false, error: 'Invalid position for EXEC_BOARD profile.' };
  }
  if (!/^[A-Za-z0-9-]+$/.test(input.student_number.trim())) {
    return { ok: false, error: 'Invalid student_number format.' };
  }

  const normalizedEmail = input.email.trim().toLowerCase();
  const tempPassword = crypto.randomBytes(12).toString('base64url');
  let authUserId: string | null = null;
  let createdNewAuth = false;

  // 1. Create or reuse existing Supabase Auth account
  const { data: createdAuth, error: authErr } = await admin.auth.admin.createUser({
    email: normalizedEmail,
    password: tempPassword,
    email_confirm: true,
  });

  if (createdAuth?.user) {
    authUserId = createdAuth.user.id;
    createdNewAuth = true;
  } else {
    const { data: listData } = await admin.auth.admin.listUsers({ perPage: 1000 });
    const existingAuth = listData?.users?.find(
      (u) => u.email?.toLowerCase() === normalizedEmail
    );
    if (!existingAuth) {
      return { ok: false, error: authErr?.message ?? 'Failed to create or locate auth user.' };
    }
    const { error: updErr } = await admin.auth.admin.updateUserById(existingAuth.id, {
      password: tempPassword,
      email_confirm: true,
    });
    if (updErr) {
      return { ok: false, error: updErr.message };
    }
    authUserId = existingAuth.id;
  }

  // 2. Upsert public.users
  const { data: upsertedUser, error: userErr } = await admin
    .from('users')
    .upsert(
      {
        supabase_auth_id: authUserId,
        student_number: input.student_number.trim(),
        first_name: input.first_name.trim(),
        last_name: input.last_name.trim(),
        email: normalizedEmail,
        is_steward: caller.is_steward ? Boolean(input.is_steward) : false,
        is_active: true,
        must_change_password: true,
      },
      { onConflict: 'email' }
    )
    .select('id')
    .single();

  if (userErr || !upsertedUser) {
    if (createdNewAuth && authUserId) await admin.auth.admin.deleteUser(authUserId);
    return { ok: false, error: userErr?.message ?? 'Failed to upsert users row.' };
  }

  // 3. Upsert public.user_emails
  const { error: emailErr } = await admin.from('user_emails').upsert(
    {
      user_id: upsertedUser.id,
      email: normalizedEmail,
      kind: input.email_kind,
      created_by: caller.id,
    },
    { onConflict: 'email' }
  );

  if (emailErr) {
    if (createdNewAuth && authUserId) {
      await admin.from('users').delete().eq('id', upsertedUser.id);
      await admin.auth.admin.deleteUser(authUserId);
    }
    return { ok: false, error: emailErr.message };
  }

  // 4. Upsert public.term_role_assignments for active term
  const { error: roleErr } = await admin.from('term_role_assignments').upsert(
    {
      academic_term_id: activeTerm.id,
      user_id: upsertedUser.id,
      committee_id: input.committee_id || null,
      position: input.position,
      profile: input.profile,
    },
    { onConflict: 'academic_term_id,user_id,position' }
  );

  if (roleErr) {
    if (createdNewAuth && authUserId) {
      await admin.from('users').delete().eq('id', upsertedUser.id);
      await admin.auth.admin.deleteUser(authUserId);
    }
    return { ok: false, error: roleErr.message };
  }

  return { ok: true, tempPassword, email: normalizedEmail };
}

export async function resetTempPasswordAction(targetUserId: string): Promise<{
  ok: boolean;
  error?: string;
  tempPassword?: string;
  email?: string;
}> {
  const ctx = await verifyAdminCaller();
  if ('error' in ctx) {
    return { ok: false, error: ctx.error };
  }
  const { admin } = ctx;

  const { data: targetUser } = await admin
    .from('users')
    .select('id, email, supabase_auth_id, is_active')
    .eq('id', targetUserId)
    .maybeSingle();

  if (!targetUser || !targetUser.supabase_auth_id || !targetUser.is_active) {
    return { ok: false, error: 'Target officer is not active or has no linked auth account.' };
  }

  const tempPassword = crypto.randomBytes(12).toString('base64url');
  const { error: authErr } = await admin.auth.admin.updateUserById(
    targetUser.supabase_auth_id,
    { password: tempPassword }
  );

  if (authErr) {
    return { ok: false, error: authErr.message };
  }

  // Setting must_change_password = true triggers trg_audit_users without ever logging tempPassword
  const { error: updErr } = await admin
    .from('users')
    .update({ must_change_password: true })
    .eq('id', targetUser.id);

  if (updErr) {
    return { ok: false, error: updErr.message };
  }

  return { ok: true, tempPassword, email: targetUser.email };
}
