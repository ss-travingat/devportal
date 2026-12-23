'use client';

import { useEffect } from 'react';

/**
 * Links from the index point at one change (/changelog/v0.1#...). The release streams
 * in after the page opens, too late for the router's own jump, so jump once it's here.
 */
export default function ScrollToHash() {
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (id) document.getElementById(id)?.scrollIntoView();
  }, []);
  return null;
}
