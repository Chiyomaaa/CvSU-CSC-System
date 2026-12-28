import crypto from 'node:crypto';

export function getQrSecret(env = process.env) {
  const secret = env.QR_CHECKIN_SECRET || env.SUPABASE_SERVICE_ROLE_KEY;
  if (secret) return secret;
  if (env.NODE_ENV === 'production') {
    throw new Error('QR_CHECKIN_SECRET or SUPABASE_SERVICE_ROLE_KEY must be configured.');
  }
  return 'dev-qr-secret';
}

export function createQrToken(eventId, secret, nowMs = Date.now()) {
  const windowSlot = Math.floor(nowMs / 60000);
  const sig = crypto
    .createHmac('sha256', secret)
    .update(`${eventId}:${windowSlot}`)
    .digest('hex')
    .slice(0, 16);

  return {
    token: `${windowSlot}.${sig}`,
    expiresInSeconds: 60 - (Math.floor(nowMs / 1000) % 60),
  };
}

export function verifyQrToken(eventId, token, secret, nowMs = Date.now()) {
  if (typeof token !== 'string') return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [slotStr, sig] = parts;
  const slot = Number(slotStr);
  if (!slotStr || !sig || !Number.isInteger(slot)) return false;

  const currentSlot = Math.floor(nowMs / 60000);
  if (Math.abs(currentSlot - slot) > 1) return false;

  const expected = crypto
    .createHmac('sha256', secret)
    .update(`${eventId}:${slot}`)
    .digest('hex')
    .slice(0, 16);

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expected);
  if (sigBuf.length !== expectedBuf.length) return false;

  return crypto.timingSafeEqual(sigBuf, expectedBuf);
}
