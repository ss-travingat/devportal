// Registry of Framer code components mirrored (unmodified) from
// ../travingat-landing/src/components/framer/ for live preview + download in devportal.
//
// Server-safe (no React imports) — used by both the listing page and the
// download API route. The actual component modules are dynamically imported
// client-side from FramerPreview.tsx, keyed by `file`.

export type FramerComponentMeta = {
  slug: string;
  title: string;
  description: string;
  file: string; // filename under src/components/framer/
  /** Devportal-only: shows "Start over" (the component itself is unchanged). */
  hasTestSession?: boolean;
};

export const FRAMER_COMPONENTS: FramerComponentMeta[] = [
  {
    slug: 'desktop-waitlist',
    title: 'Desktop waitlist',
    description: 'The waitlist email field for wide screens.',
    file: 'desktop-waitlist.tsx',
  },
  {
    slug: 'mobile-waitlist',
    title: 'Mobile waitlist',
    description: 'The waitlist email field for phones.',
    file: 'mobile-waitlist.tsx',
  },
  {
    slug: 'get-featured',
    title: 'Get Featured',
    description: 'The whole application: email, code, form and status.',
    file: 'getfeaturedMono.tsx',
    hasTestSession: true,
  },
];

export function getFramerComponent(slug: string): FramerComponentMeta | undefined {
  return FRAMER_COMPONENTS.find((c) => c.slug === slug);
}
