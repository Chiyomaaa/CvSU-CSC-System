import 'server-only';
import { NextResponse } from 'next/server';
import { createClient as createAdminClient } from '@supabase/supabase-js';
import { isRateLimited, recordFailedAttempt } from '@/lib/rate-limit';
import { getQrSecret, verifyQrToken } from '@/lib/qr-token.mjs';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id: eventId } = await context.params;
  const ip =
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
    request.headers.get('x-real-ip') ??
    'unknown';

  const { student_number, token } = (await request.json().catch(() => ({}))) as {
    student_number?: string;
    token?: string;
  };

  const sn = student_number?.trim() ?? '';
  const rateKey = `checkin:${eventId}:${sn}|${ip}`;
  const { limited, retryAfterMinutes } = await isRateLimited(rateKey);
  if (limited) {
    return NextResponse.json(
      { error: `Too many attempts. Try again in ${retryAfterMinutes} minute(s).` },
      { status: 429 }
    );
  }

  if (!sn || !/^[A-Za-z0-9-]+$/.test(sn) || /^TEST-/i.test(sn) || !token || !verifyQrToken(eventId, token, getQrSecret())) {
    await recordFailedAttempt(rateKey);
    return NextResponse.json({ error: 'Invalid student number or expired QR check-in token.' }, { status: 400 });
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    return NextResponse.json({ error: 'Server configuration missing.' }, { status: 500 });
  }

  const admin = createAdminClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const normalizedSn = sn.replace(/[^A-Za-z0-9]/g, '').toLowerCase();

  let matchedStudentNumber: string | null = null;
  let matchedUserId: string | null = null;

  const { data: member } = await admin
    .from('members')
    .select('student_number, is_active')
    .or(`student_number.eq.${sn},student_number.eq.${normalizedSn}`)
    .maybeSingle();

  if (member && member.is_active) {
    matchedStudentNumber = member.student_number;
  }

  if (!matchedStudentNumber) {
    const { data: userRows } = await admin
      .from('users')
      .select('id, student_number')
      .not('student_number', 'is', null);

    const matchedUser = (userRows ?? []).find(
      (u) => (u.student_number ?? '').replace(/[^A-Za-z0-9]/g, '').toLowerCase() === normalizedSn
    );

    if (matchedUser?.student_number) {
      matchedStudentNumber = matchedUser.student_number;
      matchedUserId = matchedUser.id;
    }
  }

  if (!matchedStudentNumber) {
    await recordFailedAttempt(rateKey);
    return NextResponse.json({ error: 'Student number not found in active member roster.' }, { status: 404 });
  }

  const { error } = await admin.from('event_attendance').insert({
    event_id: eventId,
    user_id: matchedUserId,
    student_number: matchedStudentNumber,
    status: 'PRESENT',
    check_in_time: new Date().toISOString(),
  });

  if (error) {
    if (error.code === '23505') {
      return NextResponse.json({ error: 'Already checked in for this event.' }, { status: 409 });
    }
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}
