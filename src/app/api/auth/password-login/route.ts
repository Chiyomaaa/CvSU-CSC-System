import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { createClient } from '@/lib/supabase/server';
import { clearRateLimit, isRateLimited, recordFailedAttempt } from '@/lib/rate-limit';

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
  const rateKey = `login:${normalizedEmail}|${ip}`;

  const { limited, retryAfterMinutes } = await isRateLimited(rateKey);
  if (limited) {
    console.warn(`[password-login] Rate limited for ${normalizedEmail} from ${ip}`);
    return NextResponse.json(
      {
        error: `Too many failed login attempts. Please try again in ${retryAfterMinutes} minute${
          retryAfterMinutes === 1 ? '' : 's'
        }.`,
      },
      { status: 429 }
    );
  }

  if (!normalizedEmail || !password) {
    await recordFailedAttempt(rateKey);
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
    console.warn(`[password-login] Auth failed for ${normalizedEmail}: ${error?.message ?? 'no user'}`);
    await recordFailedAttempt(rateKey);
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 401 });
  }

  // Link verified auth user to public.users on first login (SECURITY DEFINER RPC)
  const { data: linkedUserId, error: linkError } = await supabase.rpc('link_verified_auth_user');
  if (linkError || !linkedUserId) {
    console.warn(
      `[password-login] Allowlist/linking failed for ${normalizedEmail} (auth_id=${data.user.id}): ${
        linkError?.message ?? 'no active user_emails match or email unverified'
      }`
    );
    await supabase.auth.signOut();
    await recordFailedAttempt(rateKey);
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 401 });
  }

  const { data: appUser } = await supabase
    .from('users')
    .select('id, is_active')
    .eq('supabase_auth_id', data.user.id)
    .maybeSingle();

  if (!appUser || !appUser.is_active) {
    console.warn(
      `[password-login] User row missing or inactive for ${normalizedEmail} (auth_id=${data.user.id})`
    );
    await supabase.auth.signOut();
    await recordFailedAttempt(rateKey);
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 401 });
  }

  await clearRateLimit(rateKey);
  return NextResponse.json({ ok: true });
}
