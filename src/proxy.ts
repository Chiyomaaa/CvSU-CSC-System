import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { parseViewAsCookie, VIEW_AS_COOKIE_NAME } from '@/lib/view-as';

const THIRTY_DAYS_SECONDS = 60 * 60 * 24 * 30;

export async function proxy(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    return supabaseResponse;
  }

  const rememberMe = request.cookies.get('csc_remember_me')?.value === '1';

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => {
          const nextOptions = { ...options };
          if (rememberMe) {
            nextOptions.maxAge = THIRTY_DAYS_SECONDS;
          } else {
            delete nextOptions.maxAge;
            delete nextOptions.expires;
          }
          supabaseResponse.cookies.set(name, value, nextOptions);
        });
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const isPublicPath =
    request.nextUrl.pathname === '/' ||
    request.nextUrl.pathname === '/admin' ||
    request.nextUrl.pathname === '/admin/login' ||
    request.nextUrl.pathname === '/forbidden' ||
    request.nextUrl.pathname === '/robots.txt' ||
    request.nextUrl.pathname.startsWith('/forgot-password') ||
    request.nextUrl.pathname.startsWith('/reset-password') ||
    request.nextUrl.pathname.startsWith('/checkin/') ||
    request.nextUrl.pathname.startsWith('/verify/') ||
    request.nextUrl.pathname.startsWith('/auth/callback') ||
    request.nextUrl.pathname.startsWith('/api/auth/') ||
    request.nextUrl.pathname.startsWith('/api/events/');

  if (!user && !isPublicPath) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = '/admin/login';
    return NextResponse.redirect(loginUrl);
  }

  if (user) {
    const { data: appUser } = await supabase
      .from('users')
      .select('must_change_password, temp_password_expires_at, student_number, student_number_confirmed_at, is_steward')
      .eq('supabase_auth_id', user.id)
      .maybeSingle();

    const isUnsafeMethod = !['GET', 'HEAD', 'OPTIONS'].includes(request.method.toUpperCase());
    const isViewAsExempt =
      request.nextUrl.pathname.startsWith('/api/view-as') ||
      request.nextUrl.pathname.startsWith('/api/auth/');
    const activeViewAs =
      appUser?.is_steward ? parseViewAsCookie(request.cookies.get(VIEW_AS_COOKIE_NAME)?.value) : null;

    if (isUnsafeMethod && !isViewAsExempt && activeViewAs) {
      return NextResponse.json(
        { error: 'Read-only while viewing as another role. Exit View as to make changes.' },
        { status: 403 }
      );
    }

    if (appUser?.must_change_password) {
      const isExpired =
        Boolean(appUser.temp_password_expires_at) &&
        new Date(appUser.temp_password_expires_at as string).getTime() <= Date.now();

      if (isExpired) {
        await supabase.auth.signOut();
        const loginUrl = request.nextUrl.clone();
        loginUrl.pathname = '/admin/login';
        loginUrl.searchParams.set('error', 'temp_password_expired');
        return NextResponse.redirect(loginUrl);
      }

      if (
        !request.nextUrl.pathname.startsWith('/account/change-password') &&
        !request.nextUrl.pathname.startsWith('/api/auth/')
      ) {
        const changeUrl = request.nextUrl.clone();
        changeUrl.pathname = '/account/change-password';
        return NextResponse.redirect(changeUrl);
      }

      return supabaseResponse;
    }

    if (
      appUser &&
      !appUser.is_steward &&
      (!appUser.student_number || !appUser.student_number_confirmed_at) &&
      !request.nextUrl.pathname.startsWith('/account/confirm-student-number') &&
      !request.nextUrl.pathname.startsWith('/api/account/student-number') &&
      !request.nextUrl.pathname.startsWith('/api/auth/')
    ) {
      const confirmUrl = request.nextUrl.clone();
      confirmUrl.pathname = '/account/confirm-student-number';
      return NextResponse.redirect(confirmUrl);
    }

    if (request.nextUrl.pathname === '/login' || request.nextUrl.pathname === '/admin/login') {
      const dashUrl = request.nextUrl.clone();
      dashUrl.pathname = '/dashboard';
      return NextResponse.redirect(dashUrl);
    }
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|robots.txt|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
