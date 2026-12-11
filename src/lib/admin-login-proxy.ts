import { NextRequest, NextResponse } from 'next/server';

/**
 * Forwards an admin sign-in step (request a code / verify it) to Django and
 * relays its answer, including the admin_session cookie and Retry-After.
 *
 * Domain= is stripped from the cookie so it scopes to the current host:
 * Django sets Domain=.travingat.com, which the browser rejects on localhost.
 */
export async function forwardAdminLogin(request: NextRequest, backendPath: string) {
  const backendUrl = process.env.BACKEND_URL || 'http://127.0.0.1:8000';
  const body = await request.json().catch(() => ({}));

  try {
    const clientIp =
      request.headers.get('x-forwarded-for')?.split(',')[0].trim() ||
      request.headers.get('x-real-ip') ||
      '127.0.0.1';

    const res = await fetch(`${backendUrl}${backendPath}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-forwarded-for': clientIp,
      },
      body: JSON.stringify(body),
    });

    const data = await res.json().catch(() => ({}));
    const nextResponse = NextResponse.json(data, { status: res.status });

    const retryAfter = res.headers.get('retry-after');
    if (retryAfter) nextResponse.headers.set('retry-after', retryAfter);

    const rawSetCookie = res.headers.get('set-cookie');
    if (rawSetCookie) {
      const stripped = rawSetCookie
        .split(/;\s*/g)
        .filter((p) => !/^domain=/i.test(p))
        .join('; ');
      nextResponse.headers.set('set-cookie', stripped);
    }

    return nextResponse;
  } catch (err: unknown) {
    console.error('Admin sign-in backend error:', err);
    return NextResponse.json(
      { error: 'Backend connection failed. Please ensure the backend is running.' },
      { status: 503 }
    );
  }
}
