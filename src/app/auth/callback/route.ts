import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');

  if (!code) {
    return NextResponse.redirect(`${origin}/admin/login?error=not_provisioned`);
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);

  if (error || !data.user) {
    return NextResponse.redirect(`${origin}/admin/login?error=not_provisioned`);
  }

  // Link verified auth user to public.users on first login
  await supabase.rpc('link_verified_auth_user');

  // Server-side allowlist enforcement: user must be linked in public.users and active
  const { data: appUser } = await supabase
    .from('users')
    .select('id, is_active')
    .eq('supabase_auth_id', data.user.id)
    .maybeSingle();

  if (!appUser || !appUser.is_active) {
    await supabase.auth.signOut();
    return NextResponse.redirect(`${origin}/admin/login?error=not_provisioned`);
  }

  return NextResponse.redirect(`${origin}/dashboard`);
}
