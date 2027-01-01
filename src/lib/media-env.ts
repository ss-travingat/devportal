// Which backend the media pages (Media engine, Asset uploads, a file
// on its own page), Terms and privacy, and the Framer component previews talk to. Chosen with
// <ServerSwitch>, kept in a cookie so the Next.js API routes see it too.
// Everything else (sign-in, session check, Service Payments) always uses
// production.

export type MediaEnv = 'prod' | 'dev';

export const MEDIA_ENV_COOKIE = 'devportal_media_env';

export function parseMediaEnv(value: string | undefined | null): MediaEnv {
  return value === 'dev' ? 'dev' : 'prod';
}

// Backend paths the toggle may send to the dev server. Anything not listed
// here always goes to production, whatever the cookie says.
export const DEV_SWITCHABLE_PATHS = [
  '/api/media',
  '/api/internal/devportal/media',
  '/api/profiles/orphans',
  '/api/internal/devportal/policies',
  '/api/upload/presign', // the Media Engine test upload (test-upload route)
];

// The app the Framer previews call from the browser (waitlist, Get Featured).
export const APP_URLS: Record<MediaEnv, string> = {
  prod: 'https://app.travingat.com',
  dev: 'https://dev.travingat.com',
};

export function isDevSwitchable(path: string): boolean {
  const p = path.split('?')[0];
  return DEV_SWITCHABLE_PATHS.some((prefix) => p === prefix || p.startsWith(`${prefix}/`));
}
