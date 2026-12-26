'use client';

import { useState } from 'react';
import { ImageOff } from 'lucide-react';
import type { TestPhoto } from '@/types/moderation';

interface Props {
  photo: TestPhoto;
  lazy?: boolean;
  blurred?: boolean;
}

export default function TestPhotoImage({ photo, lazy = false, blurred = false }: Props) {
  const [failedUrl, setFailedUrl] = useState('');
  if (failedUrl === photo.url) {
    return (
      <span className="flex flex-col items-center gap-1.5 text-[12px] text-white/50">
        <ImageOff className="w-4 h-4" aria-hidden="true" />
        Photo not available
      </span>
    );
  }
  return (
    // Signed links to a private bucket: next/image would cache copies of the photos.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={photo.url}
      alt={photo.photo}
      loading={lazy ? 'lazy' : undefined}
      referrerPolicy="no-referrer"
      onError={() => setFailedUrl(photo.url)}
      className={`w-full h-full object-contain ${blurred ? 'blur-xl' : ''}`}
    />
  );
}
