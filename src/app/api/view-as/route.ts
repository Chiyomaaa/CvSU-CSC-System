import 'server-only';
import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { createClient } from '@/lib/supabase/server';
import {
  COMMITTEE_SCOPED_PROFILES,
  parseViewAsCookie,
  VIEW_AS_COOKIE_NAME,
  VIEW_AS_PROFILES,
  type ViewAsProfile,
  type ViewAsState,
} from '@/lib/view-as';

async function verifySteward() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { supabase, isSteward: false };
  }

  const { data: appUser } = await supabase
    .from('users')
    .select('is_steward, is_active')
    .eq('supabase_auth_id', user.id)
    .maybeSingle();

  return {
    supabase,
    isSteward: Boolean(appUser?.is_active && appUser?.is_steward),
  };
}

export async function GET() {
  const { isSteward } = await verifySteward();
  const cookieStore = await cookies();
  const raw = cookieStore.get(VIEW_AS_COOKIE_NAME)?.value;

  if (!isSteward) {
    const res = NextResponse.json({ canViewAs: false, viewAs: null });
    if (raw) {
      res.cookies.delete(VIEW_AS_COOKIE_NAME);
    }
    return res;
  }

  return NextResponse.json({
    canViewAs: true,
    viewAs: parseViewAsCookie(raw),
  });
}

export async function POST(request: Request) {
  const { supabase, isSteward } = await verifySteward();
  if (!isSteward) {
    return NextResponse.json({ error: 'Only System Stewards can use View as.' }, { status: 403 });
  }

  const body = (await request.json().catch(() => ({}))) as {
    profile?: string;
    committeeId?: string | null;
  };

  if (!body.profile || !VIEW_AS_PROFILES.includes(body.profile as ViewAsProfile)) {
    return NextResponse.json({ error: 'Invalid role selected.' }, { status: 400 });
  }

  const profile = body.profile as ViewAsProfile;
  let committeeId: string | null = null;

  if (COMMITTEE_SCOPED_PROFILES.has(profile) && body.committeeId) {
    const candidateId = body.committeeId.trim();
    const { data: committee } = await supabase
      .from('committees')
      .select('id')
      .eq('id', candidateId)
      .maybeSingle();
    if (!committee) {
      return NextResponse.json({ error: 'Invalid committee selected.' }, { status: 400 });
    }
    committeeId = committee.id;
  }

  const state: ViewAsState = { profile, committeeId };
  const res = NextResponse.json({ ok: true, viewAs: state });
  res.cookies.set(VIEW_AS_COOKIE_NAME, JSON.stringify(state), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
  });
  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true, viewAs: null });
  res.cookies.delete(VIEW_AS_COOKIE_NAME);
  return res;
}
