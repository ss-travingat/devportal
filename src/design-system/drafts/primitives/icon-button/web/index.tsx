import type { ReactNode } from 'react';
import styles from './icon-button.module.css';

export type IconButtonProps = {
  /** What the button does, such as "More options". Read out by screen readers, since the button has no words. */
  label: string;
  /**
   * The icon. Usually 16 px for 2xs and xs, 20 for sm, md and lg, 24 for xl; the More dots can be one step larger
   * in 2xs and sm, as their box has space around them.
   */
  icon: ReactNode;
  /** What happens on press. The app supplies this. On the web the press does not also reach a card or link around the button. */
  onPress?: () => void;
  /** Greys the button out and ignores presses. */
  disabled?: boolean;
  /** How big it is: 2xs 28 px, xs 32, sm 36, md 40, lg 44 (phones), xl 48 (desktop). */
  size?: '2xs' | 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  /**
   * secondary: dark grey with a thin edge, next to Follow and Connect.
   * overlay: dark glass, for buttons on top of a photo.
   * ghost: no background until hovered, such as × in a popup.
   */
  variant?: 'secondary' | 'overlay' | 'ghost';
  /** For a button that opens a menu: whether the menu is open. Leave it out for other buttons. */
  expanded?: boolean;
  /** Web only. The id of a text that explains the button. The Tooltip part sets it. */
  'aria-describedby'?: string;
};

export function IconButton({ label, icon, onPress, disabled = false, size = 'lg', variant = 'secondary', expanded, 'aria-describedby': describedBy }: IconButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-expanded={expanded}
      aria-describedby={describedBy}
      className={`${styles.button} ${styles[`size-${size}`]} ${styles[variant]}`}
      // A button on a clickable card or inside a link should not also press the card or follow the link.
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onPress?.();
      }}
      disabled={disabled}
    >
      {icon}
    </button>
  );
}
