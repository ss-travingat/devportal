import { NextRequest, NextResponse } from 'next/server';
import { adminSessionCookie, clearAdminSessionCookies } from '@/lib/admin-session-cookie';

export async function GET(request: NextRequest) {
  const backendUrl = process.env.BACKEND_URL || 'http://127.0.0.1:8000';
  const cookieHeader = request.headers.get('cookie') || '';

  try {
    const res = await fetch(`${backendUrl}/api/admin/session`, {
      method: 'GET',
      headers: {
        cookie: cookieHeader,
      },
    });

    const data = await res.json().catch(() => ({ authenticated: false }));
    const nextResponse = NextResponse.json(data, { status: res.status });

    const rawSetCookie = res.headers.get('set-cookie');
    if (rawSetCookie) {
      const stripped = rawSetCookie
        .split(/;\s*/g)
        .filter((p) => !/^domain=/i.test(p))
        .join('; ');
      nextResponse.headers.set('set-cookie', stripped);
    }

    return nextResponse;
  } catch {
    // If backend is offline, check cookie presence as fallback
    const hasAdminSession = request.cookies.has(adminSessionCookie());
    return NextResponse.json({ authenticated: hasAdminSession });
  }
}

export async function DELETE(request: NextRequest) {
  const backendUrl = process.env.BACKEND_URL || 'http://127.0.0.1:8000';
  const cookieHeader = request.headers.get('cookie') || '';

  let djangoSetCookies: string[] = [];
  try {
    const res = await fetch(`${backendUrl}/api/admin/session`, {
      method: 'DELETE',
      headers: {
        cookie: cookieHeader,
      },
    });

    if (typeof res.headers.getSetCookie === 'function') {
      djangoSetCookies = res.headers.getSetCookie();
    } else {
      const sc = res.headers.get('set-cookie');
      if (sc) djangoSetCookies = [sc];
    }
  } catch {
    // Continue with client cookie deletion if backend fails
  }

  const nextResponse = NextResponse.json({ ok: true });

  // 1. Forward Django's Set-Cookie headers
  djangoSetCookies.forEach((c) => {
    nextResponse.headers.append('set-cookie', c);
  });

  // 2. Expire it for .travingat.com and for this host (localhost / preview)
  clearAdminSessionCookies().forEach((cookie) => nextResponse.headers.append('set-cookie', cookie));

  return nextResponse;
}

