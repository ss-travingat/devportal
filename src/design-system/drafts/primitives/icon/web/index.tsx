import type tokens from '../../../../theme/tokens.json';
import { iconShapes, type IconName, type IconShape } from '../icons';

export type { IconName };

/** A colour from the theme, by name, such as 'color-white-400'. */
export type ThemeColour = Extract<keyof typeof tokens, `color-${string}`>;

export type IconProps = {
  /** Which icon, such as 'dots-grid'. The Storybook page for this part shows them all. */
  name: IconName;
  /**
   * Width as Figma gives it, in px. Without it the icon has its own size as drawn: 28, 24 or 20 px (`more-pill` is
   * 16.6 wide).
   * Icons scale evenly, lines included. On the web it is written in em (24 is 1.5em), so the icon grows with its part.
   */
  size?: number;
  /** A theme colour. Without one it takes the colour of the text around it (on mobile, white, unless the part it is in gives it one). */
  color?: ThemeColour;
  /** What the icon means, when no text says so. Without it, screen readers skip the icon. */
  label?: string;
};

export function Icon({ name, size, color, label }: IconProps) {
  const shape: IconShape = iconShapes[name];
  const width = size ?? shape.width;
  const height = (width / shape.width) * shape.height;
  return (
    <svg
      viewBox={`0 0 ${shape.width} ${shape.height}`}
      fill="none"
      focusable="false"
      style={{ display: 'block', flexShrink: 0, width: `${width / 16}em`, height: `${height / 16}em`, color: color ? `var(--${color})` : undefined }}
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
    >
      {shape.paths.map((path, i) => (
        <path
          key={i}
          d={path.d}
          fill={path.fill ? 'currentColor' : 'none'}
          stroke={path.stroke ? 'currentColor' : undefined}
          strokeWidth={path.stroke}
          strokeLinecap={path.cap}
          strokeLinejoin={path.join}
          fillRule={path.evenOdd ? 'evenodd' : undefined}
          clipRule={path.evenOdd ? 'evenodd' : undefined}
        />
      ))}
    </svg>
  );
}
