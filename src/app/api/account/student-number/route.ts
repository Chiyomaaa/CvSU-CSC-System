import 'server-only';
import { NextResponse } from 'next/server';
import { createClient as createAdminClient } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/server';

const STUDENT_NUMBER_RE = /^[A-Za-z0-9-]+$/;

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user: authUser },
  } = await supabase.auth.getUser();

  if (!authUser) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  }

  const body = (await request.json().catch(() => ({}))) as { student_number?: string };
  const value = typeof body.student_number === 'string' ? body.student_number.trim() : '';

  if (!value) {
    return NextResponse.json({ error: 'Student number is required.' }, { status: 400 });
  }
  if (!STUDENT_NUMBER_RE.test(value)) {
    return NextResponse.json(
      { error: 'Student number may only contain letters, numbers, and hyphens.' },
      { status: 400 }
    );
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    return NextResponse.json({ error: 'Server configuration missing.' }, { status: 500 });
  }

  const admin = createAdminClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: appUser, error: fetchErr } = await admin
    .from('users')
    .select('id, student_number, student_number_confirmed_at, is_steward, is_active')
    .eq('supabase_auth_id', authUser.id)
    .maybeSingle();

  if (fetchErr || !appUser || !appUser.is_active) {
    return NextResponse.json({ error: 'Account not found or inactive.' }, { status: 403 });
  }

  if (appUser.student_number_confirmed_at && !appUser.is_steward) {
    return NextResponse.json(
      { error: 'Only an admin can change a confirmed student number.' },
      { status: 403 }
    );
  }

  if (!appUser.is_steward && /^TEST-/i.test(value)) {
    return NextResponse.json(
      { error: 'The TEST- prefix is reserved for admin test accounts.' },
      { status: 400 }
    );
  }

  const { error: updateErr } = await admin
    .from('users')
    .update({
      student_number: value,
      student_number_confirmed_at: new Date().toISOString(),
    })
    .eq('id', appUser.id);

  if (updateErr) {
    if (updateErr.code === '23505') {
      return NextResponse.json(
        { error: 'That student number is already assigned to another account.' },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: updateErr.message }, { status: 400 });
  }

  await admin.rpc('log_admin_officer_action', {
    p_actor_user_id: appUser.id,
    p_target_user_id: appUser.id,
    p_action: 'UPDATE',
    p_details: {
      event: 'STUDENT_NUMBER_CONFIRMED',
      previous_student_number: appUser.student_number,
      student_number: value,
    },
  });

  return NextResponse.json({ ok: true, student_number: value });
}
