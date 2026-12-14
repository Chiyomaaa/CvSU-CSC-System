import 'server-only';
import { NextResponse } from 'next/server';
import { createClient as createAdminClient } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/server';
import { isRateLimited, recordFailedAttempt } from '@/lib/rate-limit';
import { getSiteUrl } from '@/lib/site-url';

const GENERIC_MESSAGE = 'If this email is provisioned, a reset link has been sent.';

export async function POST(request: Request) {
  const ip =
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
    request.headers.get('x-real-ip') ??
    'unknown';

  const { email } = (await request.json().catch(() => ({}))) as { email?: string };
  const normalizedEmail = email?.trim().toLowerCase() ?? '';

  const resetKey = `reset:${normalizedEmail}|${ip}`;
  const { limited, retryAfterMinutes } = await isRateLimited(resetKey);
  if (limited) {
    return NextResponse.json(
      {
        error: `Too many requests. Please try again in ${retryAfterMinutes} minute${
          retryAfterMinutes === 1 ? '' : 's'
        }.`,
      },
      { status: 429 }
    );
  }
  await recordFailedAttempt(resetKey);

  if (!normalizedEmail) {
    return NextResponse.json({ message: GENERIC_MESSAGE });
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceKey) {
    console.error('[forgot-password] SUPABASE_SERVICE_ROLE_KEY is not configured; cannot verify allowlist for password reset.');
    return NextResponse.json({ message: GENERIC_MESSAGE });
  }

  const admin = createAdminClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  // Only send reset if email is in user_emails AND linked user is_active = true
  const { data: emailRow } = await admin
    .from('user_emails')
    .select('user_id, users!inner(id, is_active, supabase_auth_id)')
    .eq('email', normalizedEmail)
    .maybeSingle();

  const linkedUser = (emailRow as { users?: { is_active: boolean; supabase_auth_id: string | null } } | null)?.users;

  if (linkedUser && linkedUser.is_active && linkedUser.supabase_auth_id) {
    const supabase = await createClient();
    const { error } = await supabase.auth.resetPasswordForEmail(normalizedEmail, {
      redirectTo: `${getSiteUrl()}/reset-password`,
    });

    if (error) {
      console.error('[forgot-password] SMTP/email delivery failed:', error.message);
    }
  }

  return NextResponse.json({ message: GENERIC_MESSAGE });
}
