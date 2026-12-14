// TEMPORARY DEV LOGIN - REMOVE
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { isDevPasswordLoginEnabled } from '@/lib/dev-auth';

export async function POST(request: Request) {
  if (!isDevPasswordLoginEnabled()) {
    return NextResponse.json({ error: 'Disabled' }, { status: 403 });
  }

  const { email, password } = (await request.json()) as {
    email?: string;
    password?: string;
  };

  if (!email || !password) {
    return NextResponse.json(
      { error: 'Invalid credentials or not provisioned.' },
      { status: 400 }
    );
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
  });

  if (error || !data.user) {
    return NextResponse.json(
      { error: 'Invalid credentials or not provisioned.' },
      { status: 401 }
    );
  }

  // Enforce allowlist: users.supabase_auth_id must be linked and is_active = true
  const { data: appUser } = await supabase
    .from('users')
    .select('id, is_active')
    .eq('supabase_auth_id', data.user.id)
    .maybeSingle();

  if (!appUser || !appUser.is_active) {
    await supabase.auth.signOut();
    return NextResponse.json(
      { error: 'Invalid credentials or not provisioned.' },
      { status: 403 }
    );
  }

  return NextResponse.json({ ok: true });
}
