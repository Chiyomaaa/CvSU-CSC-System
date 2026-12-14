import 'server-only';
import { createClient as createAdminClient } from '@supabase/supabase-js';

const WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const MAX_FAILED_ATTEMPTS = 5;

function getAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return null;
  return createAdminClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export async function isRateLimited(
  key: string
): Promise<{ limited: boolean; retryAfterMinutes: number }> {
  const admin = getAdminClient();
  if (!admin) return { limited: false, retryAfterMinutes: 0 };

  const { data } = await admin
    .from('auth_rate_limits')
    .select('attempts, reset_at')
    .eq('key', key)
    .maybeSingle();

  if (!data) return { limited: false, retryAfterMinutes: 0 };

  const resetAtMs = new Date(data.reset_at).getTime();
  const now = Date.now();

  if (now >= resetAtMs) {
    await admin.from('auth_rate_limits').delete().eq('key', key);
    return { limited: false, retryAfterMinutes: 0 };
  }

  if (data.attempts >= MAX_FAILED_ATTEMPTS) {
    const retryAfterMinutes = Math.max(1, Math.ceil((resetAtMs - now) / 60000));
    return { limited: true, retryAfterMinutes };
  }

  return { limited: false, retryAfterMinutes: 0 };
}

export async function recordFailedAttempt(key: string): Promise<void> {
  const admin = getAdminClient();
  if (!admin) return;

  const { data } = await admin
    .from('auth_rate_limits')
    .select('attempts, reset_at')
    .eq('key', key)
    .maybeSingle();

  const now = Date.now();
  if (!data || now >= new Date(data.reset_at).getTime()) {
    await admin.from('auth_rate_limits').upsert({
      key,
      attempts: 1,
      reset_at: new Date(now + WINDOW_MS).toISOString(),
    });
    return;
  }

  await admin
    .from('auth_rate_limits')
    .update({ attempts: data.attempts + 1 })
    .eq('key', key);
}

export async function clearRateLimit(key: string): Promise<void> {
  const admin = getAdminClient();
  if (!admin) return;
  await admin.from('auth_rate_limits').delete().eq('key', key);
}
