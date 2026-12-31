import type { MouseEvent } from 'react';
import styles from './flag.module.css';

export type FlagProps = {
  /** The country's name, such as "France". Read out by screen readers. */
  name: string;
  /** The flag picture. The app supplies the address. On mobile use PNG or WebP: React Native cannot draw SVG files. */
  src: string;
  /** xs 15 × 10 px (the "based in" line on phones), sm 20 × 13 (on photo thumbnails), md 24 × 16, lg 26 × 17 (rows on phones), xl 30 × 20 (the row on desktop). */
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  /** Its corners. flag: 2 px (3 px on the sm thumbnail). sm: 4 px, as on the "based in" line on desktop. */
  radius?: 'flag' | 'sm';
  /** The flag lies on a photo: it gets Figma's soft shadow (not on mobile), and a press on it does not also open the photo. */
  onPhoto?: boolean;
  /** The country's page. Leave it out when the country has no photos: the flag is then only a picture. */
  href?: string;
  /**
   * Called with `href` when the flag is pressed. On the website pass the router (`router.push`), so the page does
   * not fully reload; without it the browser follows the link. On mobile it is the only way to go anywhere.
   */
  onNavigate?: (href: string) => void;
  /** Web only. Lets the keyboard reach a flag without `href`. Set it when the flag is in a Tooltip. */
  focusable?: boolean;
  /** Web only. The id of a text about the flag. The Tooltip part sets it. */
  'aria-describedby'?: string;
};

export function Flag({ name, src, size = 'lg', radius = 'flag', onPhoto = false, href, onNavigate, focusable = false, 'aria-describedby': describedBy }: FlagProps) {
  const className = [styles.flag, styles[`size-${size}`], radius === 'sm' && styles['radius-sm'], onPhoto && styles['on-photo']]
    .filter(Boolean)
    .join(' ');
  const style = { backgroundImage: `url(${JSON.stringify(src)})` };
  if (!href)
    return (
      <span
        role="img"
        aria-label={name}
        aria-describedby={describedBy}
        tabIndex={focusable ? 0 : undefined}
        className={className}
        style={style}
        // On a photo, a press on the flag should not open the photo. Elsewhere it still reaches the button or row it is in.
        onClick={onPhoto ? (e: MouseEvent) => e.stopPropagation() : undefined}
      />
    );
  return (
    <a
      href={href}
      aria-label={`View ${name}`}
      aria-describedby={describedBy}
      className={`${className} ${styles.link}`}
      style={style}
      onClick={(e: MouseEvent) => {
        // A flag laid over a clickable photo should not also open the photo.
        e.stopPropagation();
        // Let the browser open a new tab or window when asked to.
        if (!onNavigate || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        onNavigate(href);
      }}
    />
  );
}
