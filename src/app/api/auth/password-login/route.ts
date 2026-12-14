import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { createClient } from '@/lib/supabase/server';
import { checkRateLimit } from '@/lib/rate-limit';

const GENERIC_ERROR = 'Invalid email or password.';
const THIRTY_DAYS_SECONDS = 60 * 60 * 24 * 30;

export async function POST(request: Request) {
  const ip =
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
    request.headers.get('x-real-ip') ??
    'unknown';

  const { email, password, rememberMe = false } = (await request.json().catch(() => ({}))) as {
    email?: string;
    password?: string;
    rememberMe?: boolean;
  };

  const normalizedEmail = email?.trim().toLowerCase() ?? '';

  if (
    !checkRateLimit(`ip:${ip}`).allowed ||
    (normalizedEmail && !checkRateLimit(`email:${normalizedEmail}`).allowed)
  ) {
    return NextResponse.json(
      { error: 'Too many login attempts. Please try again later.' },
      { status: 429 }
    );
  }

  if (!normalizedEmail || !password) {
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 401 });
  }

  const cookieStore = await cookies();
  if (rememberMe) {
    cookieStore.set('csc_remember_me', '1', {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: THIRTY_DAYS_SECONDS,
    });
  } else {
    cookieStore.set('csc_remember_me', '0', {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
    });
  }

  const supabase = await createClient(Boolean(rememberMe));
  const { data, error } = await supabase.auth.signInWithPassword({
    email: normalizedEmail,
    password,
  });

  if (error || !data.user) {
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 401 });
  }

  // Enforce allowlist server-side: user must be linked (via verified email trigger) and active
  const { data: appUser } = await supabase
    .from('users')
    .select('id, is_active')
    .eq('supabase_auth_id', data.user.id)
    .maybeSingle();

  if (!appUser || !appUser.is_active) {
    await supabase.auth.signOut();
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 401 });
  }

  return NextResponse.json({ ok: true });
}
