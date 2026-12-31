'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { attemptUrl, failedMark, retryDelay } from '../shapes';
import styles from './photo.module.css';

export type PhotoCrop = {
  /** The part of the photo to show, in the photo's own pixels (from the app's cropping tool). */
  pixels: { x: number; y: number; width: number; height: number };
  /** The whole photo's size in pixels. */
  mediaSize: { width: number; height: number };
  /** The zoom the crop was made at. Kept for the cropping tool; `pixels` already says what to show. */
  zoom?: number;
};

export type PhotoProps = {
  /** The photo. The app supplies the URL. */
  src: string;
  /** What the photo shows, for screen readers. Use "" for a photo that only decorates. */
  alt: string;
  /** Its width as Figma gives it, in px (80 for the phone profile photo). In em on the web, so it grows with its part. Without it, it is as wide as its box. */
  width?: number;
  /** Its shape, as width / height: 1 for a square, 339 / 223 for the phone cover. Without it, it is as tall as its box. */
  ratio?: number;
  /** Its corners, from the Radius page (`base` is 8 px). Without it, those of the box it is in. */
  radius?: 'none' | 'sm' | 'base' | 'md' | 'lg' | 'xl' | '2xl' | '3xl' | 'full';
  /** Show only this part of the photo, filling the box. Without it, the whole photo fills the box (`fit`). */
  crop?: PhotoCrop | null;
  /** A small, fast copy of the photo, shown blurred until the real one arrives. */
  thumbnailSrc?: string;
  /** Other addresses for the same photo, tried in order if `src` cannot be loaded (such as the optimised or the original file). */
  fallbacks?: string[];
  /** How many times to try each address again before moving on (after 1 s, then 2 s). */
  retries?: number;
  /** pulse: grey that fades in and out (most places). shimmer: a soft sweep that stays visible on dark panels. */
  skeleton?: 'pulse' | 'shimmer';
  /** cover: fill the box, trimming the edges. contain: show all of it. Ignored with `crop`. */
  fit?: 'cover' | 'contain';
  /** For the photo people see first: it loads straight away and fades in faster. */
  priority?: boolean;
  /** Called once the photo shows, with the address that worked and its size in pixels. */
  onLoad?: (image: { src: string; width: number; height: number }) => void;
};

/**
 * A photo that fills its box: a grey placeholder while it loads, then the photo fades in. A failed load is tried
 * again, then each fallback, and only then shows the Travingat mark in grey. Give it a `width`, a `ratio` or both;
 * whichever is left out comes from the box it is in.
 */
export function Photo(props: PhotoProps) {
  // A new photo starts over: placeholder, tries and fallbacks.
  return <PhotoLoader key={[props.src, ...(props.fallbacks ?? [])].join(' ')} {...props} />;
}

function PhotoLoader({ src, alt, crop, thumbnailSrc, fallbacks = [], retries = 2, skeleton = 'pulse', fit = 'cover', priority = false, onLoad, width, ratio, radius }: PhotoProps) {
  const sources = [src, ...fallbacks].filter(Boolean);
  const [source, setSource] = useState(0);
  const [tries, setTries] = useState(0);
  const [phase, setPhase] = useState<'loading' | 'loaded' | 'failed'>(sources.length ? 'loading' : 'failed');
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const img = useRef<HTMLImageElement>(null);
  const reported = useRef('');
  const url = sources[source] ?? '';
  const current = attemptUrl(url, tries);

  const loaded = () => {
    // Once per address: a cached photo is seen both by the effect below and by the image's own load event.
    if (reported.current === url) return;
    reported.current = url;
    const node = img.current;
    setPhase('loaded');
    onLoad?.({ src: url, width: node?.naturalWidth ?? 0, height: node?.naturalHeight ?? 0 });
  };
  const failed = () => {
    const retryable = !url.startsWith('blob:') && !url.startsWith('data:');
    if (retryable && tries < retries) {
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setTries((n) => n + 1), retryDelay(tries));
    } else if (source < sources.length - 1) {
      setSource((n) => n + 1);
      setTries(0);
    } else setPhase('failed');
  };

  // A photo that finished before the page could listen (cached, or loaded during server rendering).
  useEffect(() => {
    const node = img.current;
    if (!node?.complete || phase !== 'loading') return;
    if (node.naturalWidth > 0) loaded();
    else node.decode().then(loaded, failed);
  }, [current]); // only for the address now shown
  useEffect(() => () => clearTimeout(timer.current), []);

  // Saved records can lack the numbers (older or per-style ones): then the whole photo shows, as on the website.
  const cut = crop?.pixels?.width && crop.pixels.height && crop.mediaSize?.width && crop.mediaSize.height ? crop : undefined;
  // The crop rectangle, scaled to cover the box and centred, worked out by the browser from the box's size.
  const cropVars = cut
    ? ({
        '--px': cut.pixels.x,
        '--py': cut.pixels.y,
        '--pw': cut.pixels.width,
        '--ph': cut.pixels.height,
        '--mw': cut.mediaSize.width,
        '--mh': cut.mediaSize.height,
      } as CSSProperties)
    : undefined;

  const size: CSSProperties = {
    width: width && `${width / 16}em`,
    height: ratio && 'auto',
    aspectRatio: ratio,
    borderRadius: radius && (radius === 'none' ? 0 : radius === 'base' ? 'var(--radius)' : `var(--radius-${radius})`),
  };
  const frame = [styles.frame, phase === 'loaded' && styles.loaded, priority && styles.fast, cropVars && styles.cropFrame].filter(Boolean).join(' ');
  return (
    <div className={frame} style={size} data-phase={phase}>
      {phase !== 'failed' && <span className={`${styles.skeleton} ${styles[skeleton]}`} aria-hidden />}
      {thumbnailSrc && phase !== 'failed' && (
        <img src={thumbnailSrc} alt="" aria-hidden className={styles.thumb} loading={priority ? 'eager' : 'lazy'} decoding="async" />
      )}
      {phase === 'failed' ? (
        <div className={styles.failed} role={alt ? 'img' : undefined} aria-label={alt || undefined} aria-hidden={alt ? undefined : true}>
          <svg viewBox="0 0 64 64" aria-hidden>
            {failedMark.map((p) => (
              <path key={p.d.slice(0, 12)} d={p.d} fillRule={p.evenOdd ? 'evenodd' : undefined} clipRule={p.evenOdd ? 'evenodd' : undefined} />
            ))}
          </svg>
        </div>
      ) : (
        <img
          key={current}
          ref={img}
          src={current}
          alt={alt}
          className={`${styles.image} ${cropVars ? styles.cropped : styles[fit]}`}
          style={cropVars}
          loading={priority ? 'eager' : 'lazy'}
          fetchPriority={priority ? 'high' : undefined}
          decoding={priority ? 'auto' : 'async'}
          onLoad={loaded}
          onError={failed}
        />
      )}
    </div>
  );
}
