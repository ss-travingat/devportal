import type tokens from '../../../../theme/tokens.json';
import { logoShapes } from '../shapes';

export type LogoProps = {
  /** mark: the square app icon. wordmark: the icon with "travingat" written after it. */
  kind?: 'mark' | 'wordmark';
  /** Its height as Figma gives it, in px (36 for the mark, 29 for the wordmark). The width follows. Written in em on the web. */
  height?: number;
  /** A theme colour. Without one it takes the colour of the text around it (on mobile, white). */
  color?: Extract<keyof typeof tokens, `color-${string}`>;
  /**
   * What screen readers hear. Leave it as "Travingat" unless the logo is a link that goes somewhere specific.
   * Use "" beside words that already say Travingat: screen readers then skip the logo.
   */
  label?: string;
};

export function Logo({ kind = 'mark', height, color, label = 'Travingat' }: LogoProps) {
  const shape = logoShapes[kind];
  const h = height ?? shape.height;
  const w = (h / shape.height) * shape.width;
  return (
    <svg
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
      viewBox={`0 0 ${shape.width} ${shape.height}`}
      fill="currentColor"
      style={{ display: 'block', flexShrink: 0, width: `${w / 16}em`, height: `${h / 16}em`, color: color ? `var(--${color})` : undefined }}
    >
      {shape.paths.map((path, i) => (
        <path key={i} d={path.d} fillRule={path.evenOdd ? 'evenodd' : undefined} clipRule={path.evenOdd ? 'evenodd' : undefined} />
      ))}
    </svg>
  );
}
