'use server';

import 'server-only';
import { createClient as createAdminClient } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/server';
import { getActiveViewAs } from '@/lib/view-as-server';

export async function changePasswordAction(input: {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}): Promise<{ ok: boolean; error?: string }> {
  if (await getActiveViewAs()) {
    return { ok: false, error: 'Read-only while viewing as another role. Exit View as to make changes.' };
  }

  const { currentPassword, newPassword, confirmPassword } = input;

  if (!currentPassword) {
    return { ok: false, error: 'Current or temporary password is required.' };
  }
  if (newPassword.length < 10) {
    return { ok: false, error: 'New password must be at least 10 characters.' };
  }
  if (newPassword !== confirmPassword) {
    return { ok: false, error: 'Passwords do not match.' };
  }
  if (newPassword === currentPassword) {
    return { ok: false, error: 'New password must be different from your temporary password.' };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !user.email) {
    return { ok: false, error: 'Unauthorized. Please sign in again.' };
  }

  // Verify current/temporary password matches the active user before updating
  const { error: verifyErr } = await supabase.auth.signInWithPassword({
    email: user.email,
    password: currentPassword,
  });
  if (verifyErr) {
    return { ok: false, error: 'Current / temporary password is incorrect.' };
  }

  // 1. Update auth password first
  const { error: updateErr } = await supabase.auth.updateUser({
    password: newPassword,
  });
  if (updateErr) {
    return { ok: false, error: updateErr.message };
  }

  // 2. Clear forced-change flags via service-role client
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    return { ok: false, error: 'SUPABASE_SERVICE_ROLE_KEY is not configured on the server.' };
  }

  const admin = createAdminClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: updatedUser, error: clearErr } = await admin
    .from('users')
    .update({
      must_change_password: false,
      temp_password_expires_at: null,
    })
    .eq('supabase_auth_id', user.id)
    .select('id')
    .maybeSingle();

  if (clearErr || !updatedUser) {
    return { ok: false, error: clearErr?.message ?? 'Failed to clear password-change flag.' };
  }

  await admin.rpc('log_admin_officer_action', {
    p_actor_user_id: updatedUser.id,
    p_target_user_id: updatedUser.id,
    p_action: 'CHANGE_PASSWORD',
    p_details: {
      event: 'TEMP_PASSWORD_CLEARED',
    },
  });

  await supabase.auth.signOut({ scope: 'others' });

  return { ok: true };
}
