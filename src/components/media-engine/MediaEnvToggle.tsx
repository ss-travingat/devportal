'use client';

import React, { useSyncExternalStore } from 'react';
import { FlaskConical, Server } from 'lucide-react';
import { MEDIA_ENV_COOKIE, MediaEnv, parseMediaEnv } from '@/lib/media-env';

function readMediaEnv(): MediaEnv {
  if (typeof document === 'undefined') return 'prod';
  const match = document.cookie.match(new RegExp(`(?:^|; )${MEDIA_ENV_COOKIE}=([^;]*)`));
  return parseMediaEnv(match?.[1]);
}

/** The environment the Media Engine pages currently show (client side). */
export function useMediaEnv(): MediaEnv {
  // The cookie only changes through setMediaEnv, which reloads the page.
  return useSyncExternalStore(subscribeNever, readMediaEnv, () => 'prod');
}

const subscribeNever = () => () => {};

function setMediaEnv(env: MediaEnv) {
  const secure = window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${MEDIA_ENV_COOKIE}=${env}; Path=/; Max-Age=${60 * 60 * 24 * 30}; SameSite=Lax${secure}`;
  // Every list, count and cached query belongs to the other server now.
  window.location.reload();
}

/** Production / Dev switch for the Media Engine pages and the Framer component previews. */
export default function MediaEnvToggle() {
  const env = useMediaEnv();
  const option = (value: MediaEnv, label: string, Icon: typeof Server, active: string) => (
    <button
      type="button"
      role="radio"
      aria-checked={env === value}
      onClick={() => env !== value && setMediaEnv(value)}
      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
        env === value ? active : 'text-zinc-400 hover:text-white'
      }`}
      title={value === 'dev' ? 'Use the dev server (dev.travingat.com, dev-api.travingat.com)' : 'Use production (app.travingat.com, api.travingat.com)'}
    >
      <Icon className="w-3.5 h-3.5" />
      {label}
    </button>
  );
  return (
    <div role="radiogroup" aria-label="Environment" className="inline-flex items-center p-0.5 rounded-lg bg-zinc-900 border border-zinc-800">
      {option('prod', 'Production', Server, 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30')}
      {option('dev', 'Dev', FlaskConical, 'bg-amber-500/15 text-amber-300 border border-amber-500/30')}
    </div>
  );
}

/** Shown on every page with the toggle while it is on Dev. */
export function MediaEnvBanner({ children }: { children?: React.ReactNode }) {
  const env = useMediaEnv();
  if (env !== 'dev') return null;
  if (children) {
    return (
      <div className="flex items-center gap-2 px-4 py-2.5 rounded-lg border border-amber-500/30 bg-amber-500/10 text-amber-200 text-sm">
        <FlaskConical className="w-4 h-4 shrink-0" />
        <span>{children}</span>
      </div>
    );
  }
  return (
    <div className="flex items-center gap-2 px-4 py-2.5 rounded-lg border border-amber-500/30 bg-amber-500/10 text-amber-200 text-sm">
      <FlaskConical className="w-4 h-4 shrink-0" />
      <span>
        <strong>DEV server.</strong> Everything on this page comes from and acts on dev-api.travingat.com (bucket travingat-dev), not production.
      </span>
    </div>
  );
}
