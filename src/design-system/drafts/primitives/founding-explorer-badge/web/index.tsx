import type { MouseEvent } from 'react';
import { badgeLayers, type BadgePath } from '../shapes';
import styles from './founding-explorer-badge.module.css';

export type FoundingExplorerBadgeProps = {
  /** Where the badge leads, such as the Get Featured page. It opens in a new tab. Without it the badge is only a picture. */
  href?: string;
  /** Width and height as Figma gives them, in px (written in em on the web). Without it the badge fills the box it is placed in (the profile header uses 72 or 150 px). */
  size?: number;
  /** Stops the rings turning. They also stay still for people who ask their device for less motion. */
  still?: boolean;
  /** Web only. Lets the keyboard reach a badge without `href`. Set it when the badge is in a Tooltip. */
  focusable?: boolean;
  /** Web only. The id of a text about the badge. The Tooltip part sets it. */
  'aria-describedby'?: string;
};

function Layer({ paths, className = '' }: { paths: BadgePath[]; className?: string }) {
  return (
    <svg viewBox="0 0 152 152" fill="none" aria-hidden focusable="false" className={`${styles.layer} ${className}`}>
      {paths.map((path, i) => (
        <path
          key={i}
          d={path.d}
          fill={path.fill ? `var(--color-${path.fill})` : 'none'}
          fillOpacity={path.opacity}
          stroke={path.stroke ? `var(--color-${path.stroke})` : undefined}
          strokeWidth={path.strokeWidth}
          fillRule={path.evenOdd ? 'evenodd' : undefined}
          clipRule={path.evenOdd ? 'evenodd' : undefined}
        />
      ))}
    </svg>
  );
}

export function FoundingExplorerBadge({ href, size, still = false, focusable = false, 'aria-describedby': describedBy }: FoundingExplorerBadgeProps) {
  const art = (
    <>
      <span className={styles.glass} aria-hidden />
      <Layer paths={badgeLayers.background} />
      <Layer paths={badgeLayers.outer} className={still ? '' : styles.clockwise} />
      <Layer paths={badgeLayers.inner} className={still ? '' : styles.anticlockwise} />
    </>
  );
  const style = size ? { width: `${size / 16}em`, height: `${size / 16}em` } : undefined;

  if (!href) {
    return (
      <span role="img" aria-label="Founding Explorer" aria-describedby={describedBy} tabIndex={focusable ? 0 : undefined} className={styles.badge} style={style}>
        {art}
      </span>
    );
  }
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Founding Explorer (opens in a new tab)"
      aria-describedby={describedBy}
      className={`${styles.badge} ${styles.link}`}
      style={style}
      // The badge sits on the cover photo; keep its click from also opening the photo.
      onClick={(e: MouseEvent) => e.stopPropagation()}
    >
      {art}
    </a>
  );
}
