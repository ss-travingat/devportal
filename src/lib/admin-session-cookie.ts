/** Production's cookie. It is on .travingat.com and shared with admin and the design system site. */
const SHARED = 'admin_session';

/**
 * The admin sign-in cookie's name; the backend must use the same one (its ADMIN_SESSION_COOKIE).
 *
 * The dev backend has a name of its own, because browsers send production's cookie to every travingat.com site. So a
 * local copy of devportal that signs in to the dev backend needs that name too. The same rule as in admin.
 */
export function adminSessionCookie(): string {
  if (process.env.ADMIN_SESSION_COOKIE) return process.env.ADMIN_SESSION_COOKIE;
  return process.env.BACKEND_URL?.replace(/\/+$/, '') === 'https://dev-api.travingat.com' ? 'admin_session_dev' : SHARED;
}

/** The Set-Cookie values that sign out: on .travingat.com for the shared cookie, and on the address itself. */
export function clearAdminSessionCookies(): string[] {
  const name = adminSessionCookie();
  const gone = 'Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax; HttpOnly';
  return [
    ...(name === SHARED ? [`${name}=; Path=/; Domain=.travingat.com; ${gone}; Secure`] : []),
    `${name}=; Path=/; ${gone}`,
  ];
}
