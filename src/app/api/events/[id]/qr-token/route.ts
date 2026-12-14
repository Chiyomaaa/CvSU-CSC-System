import 'server-only';
import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

function getQrSecret(): string {
  return process.env.QR_CHECKIN_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || 'dev-qr-secret';
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id: eventId } = await context.params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const windowSlot = Math.floor(Date.now() / 60000);
  const payload = `${eventId}:${windowSlot}`;
  const sig = crypto.createHmac('sha256', getQrSecret()).update(payload).digest('hex').slice(0, 16);

  return NextResponse.json({
    token: `${windowSlot}.${sig}`,
    expiresInSeconds: 60 - (Math.floor(Date.now() / 1000) % 60),
  });
}
