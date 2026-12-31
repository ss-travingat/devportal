import type { MouseEvent, ReactNode } from 'react';
import styles from './text-link.module.css';

export type TextLinkProps = {
  /** The words, such as "Update list". */
  label: string;
  /** A page to go to. Without it, it is a button that calls `onPress`. */
  href?: string;
  /** Web only. Opens `href` in a new tab. */
  newTab?: boolean;
  /** What happens on press. On the web the press does not also reach a card around the link. */
  onPress?: () => void;
  /** cyan: an action or a link in a text. violet: a small action beside a field. plain: white. soft: grey until hovered. */
  tone?: 'cyan' | 'violet' | 'plain' | 'soft';
  /**
   * sm: 14 px. md: 16 px. inherit: a link inside a sentence, in the sentence's own font and size. Give it
   * underline="always"; it draws no icons.
   */
  size?: 'sm' | 'md' | 'inherit';
  /** hover: a line under the words when hovered. always: for a link inside a text, where colour alone is not enough. none: never. */
  underline?: 'hover' | 'always' | 'none';
  /** A small icon before the words. */
  iconStart?: ReactNode;
  /** A small icon after the words, such as an arrow. */
  iconEnd?: ReactNode;
  /** Greys it out and ignores presses. */
  disabled?: boolean;
  /** Web only. The id of a text that explains the link. The Tooltip part sets it. */
  'aria-describedby'?: string;
};

export function TextLink({
  label,
  href,
  newTab = false,
  onPress,
  tone = 'cyan',
  size = 'sm',
  underline = 'hover',
  iconStart,
  iconEnd,
  disabled = false,
  'aria-describedby': describedBy,
}: TextLinkProps) {
  const className = [styles.link, styles[tone], styles[`size-${size}`], styles[`underline-${underline}`]].join(' ');
  const content = (
    <>
      {iconStart && size !== 'inherit' && <span className={styles.icon} aria-hidden>{iconStart}</span>}
      <span className={styles.label}>{label}</span>
      {iconEnd && size !== 'inherit' && <span className={styles.icon} aria-hidden>{iconEnd}</span>}
    </>
  );

  if (href && !disabled) {
    return (
      <a
        href={href}
        className={className}
        aria-describedby={describedBy}
        target={newTab ? '_blank' : undefined}
        rel={newTab ? 'noopener noreferrer' : undefined}
        // A link inside a clickable card should not also press the card.
        onClick={(e: MouseEvent) => {
          e.stopPropagation();
          onPress?.();
        }}
      >
        {content}
        {newTab && <span className={styles.hidden}> (opens in a new tab)</span>}
      </a>
    );
  }
  return (
    <button
      type="button"
      className={className}
      onClick={(e: MouseEvent) => {
        // Nor should a button on a clickable card, or follow a link around it.
        e.preventDefault();
        e.stopPropagation();
        onPress?.();
      }}
      disabled={disabled}
      aria-describedby={describedBy}
    >
      {content}
    </button>
  );
}
