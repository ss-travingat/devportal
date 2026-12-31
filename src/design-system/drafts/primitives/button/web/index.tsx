import type { ReactNode } from 'react';
import styles from './button.module.css';

export type ButtonProps = {
  /** The words on the button, such as "Follow". */
  label: string;
  /** What happens on press. The app supplies this. */
  onPress?: () => void;
  /** Turns the button off: its own pale look, and presses are ignored. */
  disabled?: boolean;
  /**
   * primary: white, the main action on a dark page (Follow).
   * secondary: dark with a thin edge, next to a main action (Connect).
   * violet, coral, amber, cyan: the brand colours.
   * ghost: words only.
   */
  variant?: 'primary' | 'secondary' | 'violet' | 'coral' | 'amber' | 'cyan' | 'ghost';
  /** How tall it is: xs 32 px, sm 36, md 40, lg 44 (phones), xl 48 (desktop), 2xl 58. The words grow from 12 to 18 px. */
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  /** An icon before the words, no taller than their line: 16 px for xs, 20 for sm and md, 24 for the rest. */
  iconStart?: ReactNode;
  /** An icon after the words. Same sizes. */
  iconEnd?: ReactNode;
  /** Shares the free space in its row equally with the others that grow, as Follow and Connect do on phones. */
  grow?: boolean;
  /** As wide as the box it is in. */
  fullWidth?: boolean;
  /** Web only. submit: pressing it sends the form it is in. */
  type?: 'button' | 'submit';
  /** Web only. The id of a text that explains the button. The Tooltip part sets it. */
  'aria-describedby'?: string;
};

export function Button({
  label,
  onPress,
  disabled = false,
  variant = 'primary',
  size = 'lg',
  iconStart,
  iconEnd,
  grow = false,
  fullWidth = false,
  type = 'button',
  'aria-describedby': describedBy,
}: ButtonProps) {
  const className = [styles.button, styles[variant], styles[`size-${size}`], grow && styles.grow, fullWidth && styles.fullWidth].filter(Boolean).join(' ');
  return (
    <button type={type} className={className} onClick={onPress} disabled={disabled} aria-describedby={describedBy}>
      {iconStart && <span className={styles.icon} aria-hidden>{iconStart}</span>}
      <span className={styles.label}>{label}</span>
      {iconEnd && <span className={styles.icon} aria-hidden>{iconEnd}</span>}
    </button>
  );
}
