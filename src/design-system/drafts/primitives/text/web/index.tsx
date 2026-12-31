import type { CSSProperties, ReactNode } from 'react';
import type tokens from '../../../../theme/tokens.json';
import styles from './text.module.css';

/** A colour from the theme, by name, such as 'color-white-400'. */
type ThemeColour = Extract<keyof typeof tokens, `color-${string}`>;

export type TextVariant = 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6' | 'h7' | 'text-lg' | 'text-md' | 'text-sm' | 'text-xs' | 'text-xxs';

export type TextProps = {
  children: ReactNode;
  /** A style from the Typography page. h1 (64 px) to h7 (20 px) are Inter Display; text-lg (18 px) to text-xxs (10 px) are Inter. */
  variant?: TextVariant;
  /** How thick the letters are. Without it: semibold for h1 to h7, regular for the rest. */
  weight?: 'regular' | 'medium' | 'semibold' | 'bold';
  /** A theme colour. Without one it takes the colour of what is around it (on mobile, white). */
  color?: ThemeColour;
  align?: 'start' | 'center' | 'end';
  /** Cuts the text off after this many lines, with "…". */
  lines?: number;
  /**
   * Web only: the HTML element. Without it, h1 to h6 are headings of that level, h7 is an h6 and the rest are paragraphs.
   * Set it when the look and the place in the page differ, such as an h2 that looks like an h5, or 'span' inside a line.
   */
  as?: 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6' | 'p' | 'span' | 'div';
};

export function Text({ children, variant = 'text-md', weight, color, align, lines, as }: TextProps) {
  const heading = variant.startsWith('h');
  const Element = as ?? (variant === 'h7' ? 'h6' : heading ? (variant as 'h1') : 'p');
  const style: CSSProperties = {
    color: color ? `var(--${color})` : undefined,
    fontWeight: `var(--weight-${weight ?? (heading ? 'semibold' : 'regular')})`,
    textAlign: align,
    WebkitLineClamp: lines,
  };
  return (
    <Element className={[styles.text, heading ? styles.heading : styles.body, styles[variant], lines ? styles.clamp : ''].filter(Boolean).join(' ')} style={style}>
      {children}
    </Element>
  );
}
