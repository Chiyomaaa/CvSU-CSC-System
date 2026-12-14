import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';

const THIRTY_DAYS_SECONDS = 60 * 60 * 24 * 30;

export async function createClient(rememberMeOverride?: boolean) {
  const cookieStore = await cookies();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

  const rememberMe =
    rememberMeOverride !== undefined
      ? rememberMeOverride
      : cookieStore.get('csc_remember_me')?.value === '1';

  return createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            const nextOptions = { ...options };
            if (rememberMe) {
              nextOptions.maxAge = THIRTY_DAYS_SECONDS;
            } else {
              delete nextOptions.maxAge;
              delete nextOptions.expires;
            }
            cookieStore.set(name, value, nextOptions);
          });
        } catch {
          // Called from a Server Component; proxy.ts handles cookie refresh.
        }
      },
    },
  });
}
