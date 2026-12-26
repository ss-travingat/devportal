import { Suspense } from 'react';
import type { Metadata } from 'next';
import TestPhotoView from '@/components/moderation/TestPhotoView';

export const metadata: Metadata = { title: 'Test photo - Media Moderation' };

export default function TestPhotoPage() {
  return (
    <Suspense fallback={<p className="px-4 sm:px-8 py-8 text-[13px] text-white/60">Loading photo...</p>}>
      <TestPhotoView />
    </Suspense>
  );
}
