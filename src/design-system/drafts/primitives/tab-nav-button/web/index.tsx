import { tabNavActiveIconUrl, tabNavIconPaths, tabNavIconSize, tabNavIconStroke, type TabNavIconName } from '../icons';
import styles from './tab-nav-button.module.css';

export { tabNavActiveIconUrl, type TabNavIconName };

export type TabNavButtonProps = {
  /** Which icon: 'all-media', 'countries', 'collections', 'about-user' or 'about-country-collection'. */
  icon: TabNavIconName;
  /** Whether this is the open tab: shows the full-colour icon instead of the white outline. */
  active: boolean;
  /** What the tab is called, such as 'All media'. Required, because the button has no text. */
  label: string;
  onPress: () => void;
};

export function TabNavButton({ icon, active, label, onPress }: TabNavButtonProps) {
  return (
    <button type="button" className={styles.button} aria-label={label} aria-pressed={active} onClick={onPress}>
      <span className={styles.icons}>
        <svg
          className={`${styles.layer} ${active ? styles.hidden : styles.outlineShown}`}
          width={tabNavIconSize}
          height={tabNavIconSize}
          viewBox={`0 0 ${tabNavIconSize} ${tabNavIconSize}`}
          fill="none"
          focusable="false"
          aria-hidden
        >
          {tabNavIconPaths[icon].map((path) => (
            <path
              key={path.d}
              d={path.d}
              stroke="currentColor"
              strokeWidth={tabNavIconStroke}
              strokeLinecap="round"
              strokeLinejoin={path.roundJoin ? 'round' : undefined}
            />
          ))}
        </svg>
        {/* eslint-disable-next-line @next/next/no-img-element -- fixed-size CDN icon: nothing to optimise or crop */}
        <img
          className={`${styles.layer} ${active ? styles.colourShown : styles.hidden}`}
          src={tabNavActiveIconUrl(icon)}
          alt=""
          width={tabNavIconSize}
          height={tabNavIconSize}
          draggable={false}
        />
      </span>
    </button>
  );
}
