import 'server-only';
import { cookies } from 'next/headers';
import { createClient } from '@/lib/supabase/server';
import { parseViewAsCookie, VIEW_AS_COOKIE_NAME, type ViewAsState } from '@/lib/view-as';

export async function getActiveViewAs(): Promise<ViewAsState | null> {
  const cookieStore = await cookies();
  const parsed = parseViewAsCookie(cookieStore.get(VIEW_AS_COOKIE_NAME)?.value);
  if (!parsed) return null;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: appUser } = await supabase
    .from('users')
    .select('is_steward, is_active')
    .eq('supabase_auth_id', user.id)
    .maybeSingle();

  if (!appUser || !appUser.is_active || !appUser.is_steward) {
    return null;
  }

  return parsed;
}
