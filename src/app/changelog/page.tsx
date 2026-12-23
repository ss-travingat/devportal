import type { Metadata } from 'next';
import { Suspense } from 'react';
import ChangelogIndex from '@/components/changelog/ChangelogIndex';
import { loadChangelog } from '@/lib/changelog';

export const metadata: Metadata = { title: 'Changelog - Devportal' };

export default function ChangelogPage() {
  const { releases, unreleased } = loadChangelog();
  return (
    <div className="px-4 sm:px-8 py-8 max-w-[900px] w-full">
      <h1 className="text-[22px] font-bold tracking-tight text-white">Changelog</h1>
      <p className="text-[13px] text-white/60 mt-1 mb-6">
        What reached production in the app, admin and API, newest first. Unreleased changes are on the dev server only.
      </p>
      <Suspense fallback={<p className="py-16 text-center text-white/40 text-[13px]">Loading changelog...</p>}>
        <ChangelogIndex releases={releases} unreleased={unreleased} />
      </Suspense>
    </div>
  );
}
