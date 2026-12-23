'use client';

import { useState, useSyncExternalStore } from 'react';
import { RotateCcw } from 'lucide-react';
import FramerPreview from './FramerPreview';
import MediaEnvToggle, { MediaEnvBanner, useMediaEnv } from '@/components/media-engine/MediaEnvToggle';
import { APP_URLS } from '@/lib/media-env';

// The Production / Dev switch picks which copy of the app the preview talks to
// (app.travingat.com or dev.travingat.com). On Production, every sign-up and
// application made here is real: it lands in the production database and sends
// real emails.
//
// The reset button is a devportal-only testing aid, not part of the Framer
// component. The Get Featured flow is backed by a real cookie session on the
// app, so once you've applied/verified there's no way to re-run the flow from
// the component's own UI (by design). This clears that session and remounts the
// component so QA can go through email -> OTP -> application again.
const subscribeNever = () => () => {};

export default function FramerPreviewPanel({
  slug,
  resettable = false,
}: {
  slug: string;
  resettable?: boolean;
}) {
  const env = useMediaEnv();
  // The server render can't read the switch's cookie; mount the preview only in
  // the browser, so it never calls production while the switch says Dev.
  const inBrowser = useSyncExternalStore(subscribeNever, () => true, () => false);
  const appUrl = APP_URLS[env];
  const appHost = new URL(appUrl).host;
  const [instance, setInstance] = useState(0);
  const [resetting, setResetting] = useState(false);

  const handleReset = async () => {
    setResetting(true);
    try {
      await fetch(`${appUrl}/api/auth/logout-user`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
    } catch {
      // best-effort — remount regardless so the local form state resets
    }
    setResetting(false);
    setInstance((n) => n + 1);
  };

  return (
    <div className="w-full">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <MediaEnvToggle />
        {resettable && (
          <button
            type="button"
            onClick={handleReset}
            disabled={resetting}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-zinc-700/60 bg-zinc-800/40 text-[12px] text-white/70 hover:text-white hover:bg-zinc-800/70 transition-colors disabled:opacity-50"
            title={`Clears the ${appHost} test session and restarts the flow from the email step`}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            {resetting ? 'Resetting...' : 'Reset test session'}
          </button>
        )}
      </div>
      <div className="mb-6">
        <MediaEnvBanner>
          <strong>DEV server.</strong> This preview talks to {appHost}: sign-ups, applications and emails go to the dev
          database, not production.
        </MediaEnvBanner>
        {env === 'prod' && (
          <p className="text-[12px] text-white/50">
            Talks to <span className="font-mono">{appHost}</span>: anything you submit here is real. Switch to Dev to try
            it safely.
          </p>
        )}
      </div>
      <div className="w-full max-w-[480px] mx-auto">
        {inBrowser && <FramerPreview key={`${env}-${instance}`} slug={slug} appUrl={appUrl} />}
      </div>
    </div>
  );
}
