'use server';

import 'server-only';
import { createClient as createAdminClient } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/server';
import { generateTempPassword } from '@/lib/temp-password.mjs';
import { parseOfficerCsv } from '@/lib/officer-csv.mjs';
import { PermissionProfile, PositionType } from '@/lib/types';
import { getActiveViewAs } from '@/lib/view-as-server';

const VALID_POSITIONS = new Set<PositionType>([
  'PRESIDENT',
  'VP_INTERNAL',
  'VP_EXTERNAL',
  'SECRETARY',
  'TREASURER',
  'AUDITOR',
  'PUBLIC_RELATIONS_OFFICER',
  'EVENT_COORDINATOR',
  'EVENT_DESIGNER',
  'PHOTOGRAPHER',
  'VIDEOGRAPHER',
  'SOCIAL_MEDIA_MANAGER',
  'SCA_MANAGER',
  'LAYOUT_ARTIST',
  'CAPTION_WRITER',
  'SECRETARIAT_OFFICER',
  'FINANCE_STAFF',
  'SPONSORSHIP_OFFICER',
  'MEMBERSHIP_OFFICER',
  'PROPERTY_MANAGER',
  'INTERNAL_AFFAIRS_OFFICER',
  'EXTERNAL_AFFAIRS_OFFICER',
  'FACULTY_ADVISER',
  'SYSTEM_ADMIN',
]);

const VALID_PROFILES = new Set<PermissionProfile>([
  'EXEC_BOARD',
  'COMMITTEE_LEAD',
  'CREATIVE_STAFF',
  'SECRETARIAT',
  'FINANCE_STAFF',
  'AFFAIRS_STAFF',
]);

const TEMP_PASSWORD_TTL_MS = 72 * 60 * 60 * 1000;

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
  'PUBLIC_RELATIONS_OFFICER',
  'SYSTEM_ADMIN',
];

async function verifyAdminCaller() {
  if (await getActiveViewAs()) {
    return { error: 'Read-only while viewing as another role. Exit View as to make changes.' as const };
  }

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

type AdminCtx = Exclude<Awaited<ReturnType<typeof verifyAdminCaller>>, { error: string }>;

async function provisionSingleOfficer(
  ctx: AdminCtx,
  input: AddOfficerInput
): Promise<{
  ok: boolean;
  error?: string;
  tempPassword?: string;
  email?: string;
}> {
  const { caller, activeTerm, admin } = ctx;

  if ((input.profile === 'EXEC_BOARD' || input.is_steward) && !caller.is_steward) {
    return { ok: false, error: 'Only System Stewards can grant EXEC_BOARD or steward status.' };
  }
  if (input.profile === 'EXEC_BOARD' && !EXEC_POSITIONS.includes(input.position)) {
    return { ok: false, error: 'Invalid position for EXEC_BOARD profile.' };
  }
  const trimmedStudentNumber = (input.student_number ?? '').trim();
  if (trimmedStudentNumber && !/^[A-Za-z0-9-]+$/.test(trimmedStudentNumber)) {
    return { ok: false, error: 'Invalid student_number format.' };
  }
  if (trimmedStudentNumber && /^TEST-/i.test(trimmedStudentNumber) && !caller.is_steward) {
    return { ok: false, error: 'The TEST- prefix is reserved for admin test accounts.' };
  }

  const normalizedEmail = input.email.trim().toLowerCase();
  if (!normalizedEmail || !normalizedEmail.includes('@')) {
    return { ok: false, error: 'Invalid email address.' };
  }

  const tempPassword = generateTempPassword();
  const expiresAt = new Date(Date.now() + TEMP_PASSWORD_TTL_MS).toISOString();
  let authUserId: string | null = null;
  let createdNewAuth = false;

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

  const { data: upsertedUser, error: userErr } = await admin
    .from('users')
    .upsert(
      {
        supabase_auth_id: authUserId,
        student_number: trimmedStudentNumber || null,
        first_name: input.first_name.trim(),
        last_name: input.last_name.trim(),
        email: normalizedEmail,
        is_steward: caller.is_steward ? Boolean(input.is_steward) : false,
        is_active: true,
        must_change_password: true,
        temp_password_expires_at: expiresAt,
      },
      { onConflict: 'email' }
    )
    .select('id')
    .single();

  if (userErr || !upsertedUser) {
    if (createdNewAuth && authUserId) await admin.auth.admin.deleteUser(authUserId);
    return { ok: false, error: userErr?.message ?? 'Failed to upsert users row.' };
  }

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

  await admin.rpc('log_admin_officer_action', {
    p_actor_user_id: caller.id,
    p_target_user_id: upsertedUser.id,
    p_action: 'CREATE_OFFICER',
    p_details: {
      email: normalizedEmail,
      profile: input.profile,
      position: input.position,
      temp_password_expires_at: expiresAt,
    },
  });

  return { ok: true, tempPassword, email: normalizedEmail };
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
  return provisionSingleOfficer(ctx, input);
}

export interface BulkOfficerResultItem {
  lineNumber: number;
  name: string;
  email: string;
  ok: boolean;
  tempPassword?: string;
  error?: string;
}

export async function bulkAddOfficersAction(csvText: string): Promise<{
  ok: boolean;
  error?: string;
  results?: BulkOfficerResultItem[];
}> {
  const ctx = await verifyAdminCaller();
  if ('error' in ctx) {
    return { ok: false, error: ctx.error };
  }

  const parsed = parseOfficerCsv(csvText);
  if (!parsed.ok) {
    return { ok: false, error: parsed.error };
  }

  const { data: committees } = await ctx.admin.from('committees').select('id, slug');
  const slugToId = new Map<string, string>(
    (committees ?? []).map((c: { id: string; slug: string }) => [c.slug.toLowerCase(), c.id])
  );

  const results: BulkOfficerResultItem[] = [];
  for (const row of parsed.rows) {
    const name = `${row.first_name} ${row.last_name}`.trim();
    if (!row.first_name || !row.last_name) {
      results.push({ lineNumber: row.lineNumber, name, email: row.email, ok: false, error: 'Missing first or last name.' });
      continue;
    }
    if (!VALID_POSITIONS.has(row.position as PositionType)) {
      results.push({ lineNumber: row.lineNumber, name, email: row.email, ok: false, error: `Unknown position: ${row.position}` });
      continue;
    }
    if (!VALID_PROFILES.has(row.profile as PermissionProfile)) {
      results.push({ lineNumber: row.lineNumber, name, email: row.email, ok: false, error: `Unknown profile: ${row.profile}` });
      continue;
    }

    const slug = row.committee_slug.trim().toLowerCase();
    const committeeId = slug ? slugToId.get(slug) ?? null : null;
    if (slug && !committeeId) {
      results.push({ lineNumber: row.lineNumber, name, email: row.email, ok: false, error: `Unknown committee_slug: ${row.committee_slug}` });
      continue;
    }

    const res = await provisionSingleOfficer(ctx, {
      student_number: row.student_number,
      first_name: row.first_name,
      last_name: row.last_name,
      email: row.email,
      email_kind: row.email_kind === 'personal' ? 'personal' : 'school',
      committee_id: committeeId,
      position: row.position as PositionType,
      profile: row.profile as PermissionProfile,
      is_steward: false,
    });

    results.push({
      lineNumber: row.lineNumber,
      name,
      email: res.email ?? row.email,
      ok: res.ok,
      tempPassword: res.tempPassword,
      error: res.error,
    });
  }

  return { ok: true, results };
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
  const { caller, admin } = ctx;

  const { data: targetUser } = await admin
    .from('users')
    .select('id, email, supabase_auth_id, is_active')
    .eq('id', targetUserId)
    .maybeSingle();

  if (!targetUser || !targetUser.supabase_auth_id || !targetUser.is_active) {
    return { ok: false, error: 'Target officer is not active or has no linked auth account.' };
  }

  const tempPassword = generateTempPassword();
  const expiresAt = new Date(Date.now() + TEMP_PASSWORD_TTL_MS).toISOString();
  const { error: authErr } = await admin.auth.admin.updateUserById(
    targetUser.supabase_auth_id,
    { password: tempPassword }
  );

  if (authErr) {
    return { ok: false, error: authErr.message };
  }

  const { error: updErr } = await admin
    .from('users')
    .update({ must_change_password: true, temp_password_expires_at: expiresAt })
    .eq('id', targetUser.id);

  if (updErr) {
    return { ok: false, error: updErr.message };
  }

  await admin.rpc('log_admin_officer_action', {
    p_actor_user_id: caller.id,
    p_target_user_id: targetUser.id,
    p_action: 'RESET_TEMP_PASSWORD',
    p_details: {
      email: targetUser.email,
      temp_password_expires_at: expiresAt,
    },
  });

  return { ok: true, tempPassword, email: targetUser.email };
}
