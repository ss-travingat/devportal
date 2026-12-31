import { cookies } from 'next/headers';
import { adminSessionCookie } from '@/lib/admin-session-cookie';
import { MEDIA_ENV_COOKIE, isDevSwitchable, parseMediaEnv } from '@/lib/media-env';

const BACKEND_URL = process.env.BACKEND_URL || 'http://127.0.0.1:8000';
const DEVPORTAL_TOKEN = process.env.DEVPORTAL_API_TOKEN || '';

// The dev server (Media Engine toggle). Its own token: dev's DEVPORTAL_API_TOKEN,
// never production's. The browser's admin_session is a production session and
// is never sent to dev; the proxy (src/proxy.ts) has already checked it.
const DEV_BACKEND_URL = process.env.DEV_BACKEND_URL || 'https://dev-api.travingat.com';
const DEV_DEVPORTAL_TOKEN = process.env.DEV_DEVPORTAL_API_TOKEN || '';

export async function backendFetch(path: string, options: RequestInit = {}): Promise<Response> {
  let normalizedPath = path.startsWith('/') ? path : `/${path}`;

  // Ensure trailing slash for router root /api/media to avoid 301 redirects
  if (normalizedPath === '/api/media' || normalizedPath.startsWith('/api/media?')) {
    normalizedPath = normalizedPath.replace('/api/media', '/api/media/');
  }

  let cookieStore: Awaited<ReturnType<typeof cookies>> | null = null;
  try {
    cookieStore = await cookies();
  } catch {
    // cookies() unavailable outside request context (e.g. build time)
  }

  if (isDevSwitchable(normalizedPath) && parseMediaEnv(cookieStore?.get(MEDIA_ENV_COOKIE)?.value) === 'dev') {
    return devFetch(normalizedPath, options);
  }

  const url = `${BACKEND_URL}${normalizedPath}`;
  const headers = new Headers(options.headers || {});

  // Try to forward session cookies from the incoming browser request
  let hasSessionCookie = false;
  if (cookieStore) {
    const adminSession = cookieStore.get(adminSessionCookie())?.value;
    const cmsSession = cookieStore.get('cms_session')?.value;
    const cookieParts: string[] = [];
    if (adminSession) cookieParts.push(`${adminSessionCookie()}=${adminSession}`);
    if (cmsSession) cookieParts.push(`cms_session=${cmsSession}`);

    if (cookieParts.length > 0) {
      hasSessionCookie = true;
      if (!headers.has('Cookie')) {
        headers.set('Cookie', cookieParts.join('; '));
      }
    }
  }

  // Supply the bearer token only for server-to-server calls where no session
  // cookie is present. When a real admin_session cookie exists, Django
  // authenticates through that instead, keeping the token out of the wire.
  if (!hasSessionCookie && !headers.has('Authorization') && DEVPORTAL_TOKEN) {
    headers.set('Authorization', `Bearer ${DEVPORTAL_TOKEN}`);
  }

  return fetch(url, {
    ...options,
    headers,
  });
}

/** Always the dev server, whatever the Production / Dev switch says. */
export async function devFetch(path: string, options: RequestInit): Promise<Response> {
  if (!DEV_DEVPORTAL_TOKEN) {
    return Response.json(
      { error: 'The dev server is not set up in devportal (DEV_DEVPORTAL_API_TOKEN is missing).', is_offline: true },
      { status: 503 }
    );
  }
  const headers = new Headers(options.headers || {});
  // Production cookies never go to dev.
  headers.delete('Cookie');
  headers.set('Authorization', `Bearer ${DEV_DEVPORTAL_TOKEN}`);
  // Cloudflare refuses some default client User-Agents.
  if (!headers.has('User-Agent')) headers.set('User-Agent', 'TravingatDevportal/1.0');
  return fetch(`${DEV_BACKEND_URL}${path}`, { ...options, headers });
}
