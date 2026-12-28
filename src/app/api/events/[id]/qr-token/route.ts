import 'server-only';
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createQrToken, getQrSecret } from '@/lib/qr-token.mjs';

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

  const { data: appUser } = await supabase
    .from('users')
    .select('id, is_active, is_steward')
    .eq('supabase_auth_id', user.id)
    .maybeSingle();

  if (!appUser || !appUser.is_active) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  if (!appUser.is_steward) {
    const { data: roleRow } = await supabase
      .from('term_role_assignments')
      .select('id')
      .eq('user_id', appUser.id)
      .in('profile', ['EXEC_BOARD', 'SECRETARIAT', 'COMMITTEE_LEAD'])
      .limit(1)
      .maybeSingle();

    if (!roleRow) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
  }

  return NextResponse.json(createQrToken(eventId, getQrSecret()));
}
