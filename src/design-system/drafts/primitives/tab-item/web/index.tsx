import type { ReactNode } from 'react';
import styles from './tab-item.module.css';

export type TabItemProps = {
  /** The words, such as "Countries". */
  label: string;
  /** Whether this is the open tab. The app keeps track. */
  active: boolean;
  onPress: () => void;
  /** A 20 or 24 px icon before the words. */
  iconStart?: ReactNode;
};

export function TabItem({ label, active, onPress, iconStart }: TabItemProps) {
  return (
    <button type="button" aria-pressed={active} className={`${styles.tab} ${active ? styles.active : ''}`} onClick={onPress}>
      {iconStart && <span className={styles.icon} aria-hidden>{iconStart}</span>}
      <span className={styles.label}>{label}</span>
    </button>
  );
}
