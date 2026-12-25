import 'server-only';
import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { createClient as createAdminClient } from '@supabase/supabase-js';
import { isRateLimited, recordFailedAttempt } from '@/lib/rate-limit';

function getQrSecret(): string {
  return process.env.QR_CHECKIN_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || 'dev-qr-secret';
}

function verifyQrToken(eventId: string, token: string): boolean {
  const [slotStr, sig] = token.split('.');
  const slot = Number(slotStr);
  if (!slotStr || !sig || Number.isNaN(slot)) return false;

  const currentSlot = Math.floor(Date.now() / 60000);
  if (Math.abs(currentSlot - slot) > 1) return false;

  const expected = crypto
    .createHmac('sha256', getQrSecret())
    .update(`${eventId}:${slot}`)
    .digest('hex')
    .slice(0, 16);

  return crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
}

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

  if (!sn || !/^[A-Za-z0-9-]+$/.test(sn) || /^TEST-/i.test(sn) || !token || !verifyQrToken(eventId, token)) {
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

  const { data: member } = await admin
    .from('members')
    .select('student_number, is_active')
    .eq('student_number', sn)
    .maybeSingle();

  if (!member || !member.is_active) {
    await recordFailedAttempt(rateKey);
    return NextResponse.json({ error: 'Student number not found in active member roster.' }, { status: 404 });
  }

  const { error } = await admin.from('event_attendance').insert({
    event_id: eventId,
    student_number: sn,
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
