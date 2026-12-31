import type { ReactNode } from 'react';
import styles from './tag.module.css';

export type TagProps = {
  /** The words, such as "Hiking". */
  label: string;
  /** How tall it is: xs 19 px, sm 22, md 28, lg 32 (filled: md 32, lg 40). */
  size?: 'xs' | 'sm' | 'md' | 'lg';
  /** outlined: near-black with a thin edge and grey words. filled: dark grey with white words, as the interests. */
  look?: 'outlined' | 'filled';
  /** oval: round ends. squared: slightly rounded corners. */
  shape?: 'oval' | 'squared';
  /** A small icon or emoji before the words. */
  iconStart?: ReactNode;
};

// One emoji as a person sees it: a flag, or a picture with its skin tone and any joined parts.
const picture = String.raw`(?:\p{Emoji_Presentation}\uFE0F?|\p{Extended_Pictographic}(?:\uFE0F|(?=\p{Emoji_Modifier})))\p{Emoji_Modifier}?`;
const oneEmoji = new RegExp(String.raw`^(?:\p{Regional_Indicator}{2}|${picture}(?:\u200D${picture})*)$`, 'u');

export function Tag({ label, size = 'md', look = 'outlined', shape = 'oval', iconStart }: TagProps) {
  const single = typeof iconStart === 'string' && oneEmoji.test(iconStart);
  return (
    <span className={`${styles.tag} ${styles[look]} ${styles[shape]} ${styles[`size-${size}`]}`}>
      {iconStart && (
        // An emoji is words too, so it takes their type. A drawn icon keeps the size around it (the Icon part is in em).
        <span className={`${styles.icon} ${typeof iconStart === 'string' ? styles.emoji : ''} ${single ? styles.picture : ''}`} aria-hidden>
          {single ? <span>{iconStart}</span> : iconStart}
        </span>
      )}
      <span className={styles.label}>{label}</span>
    </span>
  );
}
