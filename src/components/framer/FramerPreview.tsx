'use client';

import dynamic from 'next/dynamic';

// The landing app's own proxy (src/app/api/[...path]/route.ts in travingat-landing)
// rewrites /api/* to its backend, so the waitlist bars post exactly where they do
// when live on the Framer site: app.travingat.com, or dev.travingat.com when the
// Production / Dev switch is on Dev.

const Waitlist = dynamic(() => import('./Waitlist'), { ssr: false });
const DesktopWaitlist = dynamic(() => import('./desktop-waitlist'), { ssr: false });
const MobileWaitlist = dynamic(() => import('./mobile-waitlist'), { ssr: false });
const GetFeatured = dynamic(() => import('./getfeaturedMono'), { ssr: false });

export default function FramerPreview({ slug, appUrl }: { slug: string; appUrl: string }) {
  const waitlistApiUrl = `${appUrl}/api/waitlist`;
  switch (slug) {
    case 'waitlist':
      return <Waitlist apiUrl={waitlistApiUrl} />;
    case 'desktop-waitlist':
      return <DesktopWaitlist apiUrl={waitlistApiUrl} />;
    case 'mobile-waitlist':
      return <MobileWaitlist apiUrl={waitlistApiUrl} />;
    case 'get-featured':
      return <GetFeatured appUrl={appUrl} />;
    default:
      return null;
  }
}
