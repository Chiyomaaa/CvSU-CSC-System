import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { createClient as createAdminClient } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/server';
import { clearRateLimit, isRateLimited, recordFailedAttempt } from '@/lib/rate-limit';

const THIRTY_DAYS_SECONDS = 60 * 60 * 24 * 30;

function makeRefCode(): string {
  return crypto.randomBytes(2).toString('hex').toUpperCase();
}

function hashEmail(email: string): string {
  return crypto.createHash('sha256').update(email).digest('hex');
}

async function recordFailure(
  refCode: string,
  email: string,
  ip: string,
  reason:
    | 'bad_password'
    | 'no_auth_user'
    | 'not_in_allowlist'
    | 'profile_inactive'
    | 'no_active_role'
    | 'link_failed'
    | 'rate_limited'
    | 'other'
) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return;
  const admin = createAdminClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  await admin.rpc('log_login_failure', {
    p_ref_code: refCode,
    p_email_hash: hashEmail(email),
    p_ip: ip,
    p_reason: reason,
  });
}

export async function POST(request: Request) {
  const refCode = makeRefCode();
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
    await recordFailure(refCode, normalizedEmail, ip, 'rate_limited');
    return NextResponse.json(
      {
        error: `Too many failed login attempts. Please try again in ${retryAfterMinutes} minute${
          retryAfterMinutes === 1 ? '' : 's'
        }. (Ref: ${refCode})`,
      },
      { status: 429 }
    );
  }

  if (!normalizedEmail || !password) {
    await recordFailedAttempt(rateKey);
    await recordFailure(refCode, normalizedEmail, ip, 'bad_password');
    return NextResponse.json(
      { error: `Invalid email or password. (Ref: ${refCode})` },
      { status: 401 }
    );
  }

  const cookieStore = await cookies();
  if (rememberMe) {
    cookieStore.set('csc_remember_me', '1', {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: THIRTY_DAYS_SECONDS,
    });
  } else {
    cookieStore.set('csc_remember_me', '0', {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
    });
  }

  const supabase = await createClient(Boolean(rememberMe));
  const { data, error } = await supabase.auth.signInWithPassword({
    email: normalizedEmail,
    password,
  });

  if (error || !data.user) {
    await recordFailedAttempt(rateKey);
    await recordFailure(refCode, normalizedEmail, ip, 'bad_password');
    return NextResponse.json(
      { error: `Invalid email or password. (Ref: ${refCode})` },
      { status: 401 }
    );
  }

  // Password was CORRECT; check allowlist/linking/profile/role
  const { data: linkedUserId, error: linkError } = await supabase.rpc('link_verified_auth_user');
  if (linkError || !linkedUserId) {
    await supabase.auth.signOut();
    await recordFailedAttempt(rateKey);
    await recordFailure(
      refCode,
      normalizedEmail,
      ip,
      linkError ? 'link_failed' : 'not_in_allowlist'
    );
    return NextResponse.json(
      {
        error: `Your account is signed in but not fully set up. Contact an admin and quote Ref: ${refCode}`,
      },
      { status: 403 }
    );
  }

  const { data: appUser } = await supabase
    .from('users')
    .select('id, is_active, is_steward, must_change_password, temp_password_expires_at')
    .eq('supabase_auth_id', data.user.id)
    .maybeSingle();

  if (!appUser || !appUser.is_active) {
    await supabase.auth.signOut();
    await recordFailedAttempt(rateKey);
    await recordFailure(refCode, normalizedEmail, ip, 'profile_inactive');
    return NextResponse.json(
      {
        error: `Your account is signed in but not fully set up. Contact an admin and quote Ref: ${refCode}`,
      },
      { status: 403 }
    );
  }

  if (
    appUser.must_change_password &&
    appUser.temp_password_expires_at &&
    new Date(appUser.temp_password_expires_at).getTime() <= Date.now()
  ) {
    await supabase.auth.signOut();
    return NextResponse.json(
      { error: 'Temporary password expired. Ask an admin to reset it.' },
      { status: 403 }
    );
  }

  if (!appUser.is_steward) {
    const { data: activeTerm } = await supabase
      .from('academic_terms')
      .select('id')
      .eq('is_active', true)
      .maybeSingle();

    const { data: roleRow } = activeTerm
      ? await supabase
          .from('term_role_assignments')
          .select('id')
          .eq('academic_term_id', activeTerm.id)
          .eq('user_id', appUser.id)
          .limit(1)
          .maybeSingle()
      : { data: null };

    if (!roleRow) {
      await supabase.auth.signOut();
      await recordFailedAttempt(rateKey);
      await recordFailure(refCode, normalizedEmail, ip, 'no_active_role');
      return NextResponse.json(
        {
          error: `Your account is signed in but not fully set up. Contact an admin and quote Ref: ${refCode}`,
        },
        { status: 403 }
      );
    }
  }

  await clearRateLimit(rateKey);
  return NextResponse.json({ ok: true, mustChangePassword: Boolean(appUser.must_change_password) });
}
