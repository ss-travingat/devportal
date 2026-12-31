import type tokens from '../../../../theme/tokens.json';
import styles from './spinner.module.css';

type ThemeColour = Extract<keyof typeof tokens, `color-${string}`>;

export type SpinnerProps = {
  /**
   * Width as the website draws it, in px: 16 or 14 in a button, 24 while a list loads more, 32 while a page or a window loads, 10 beside small words.
   * On the web it is written in em (16 is 1em), so the ring grows with the words around it.
   */
  size?: number;
  /** A theme colour. Without one it takes the colour of the text around it (on mobile, the part it sits in, or white). */
  color?: ThemeColour;
  /** What is loading, read out by screen readers. Leave it out beside words like "Saving…", which already say it. */
  label?: string;
};

export function Spinner({ size = 16, color, label }: SpinnerProps) {
  return (
    <span
      className={size < 12 ? `${styles.spinner} ${styles.thin}` : styles.spinner}
      style={{ width: `${size / 16}em`, height: `${size / 16}em`, color: color ? `var(--${color})` : undefined }}
      {...(label ? { role: 'status' } : { 'aria-hidden': true })}
    >
      {label && <span className={styles.words}>{label}</span>}
    </span>
  );
}
