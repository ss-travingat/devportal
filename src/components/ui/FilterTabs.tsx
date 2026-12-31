"use client";

import { TabItem } from "@/design-system";
import styles from "./FilterTabs.module.css";

/** One set of filters above a list, with how many each has. Slides sideways when they don't fit. */
export function FilterTabs<Id extends string>({
  label,
  tabs,
  value,
  onChange,
}: {
  /** What they filter, for screen readers. */
  label: string;
  /** The count is left out while it isn't known. */
  tabs: { id: Id; label: string; count?: number }[];
  value: Id;
  onChange: (id: Id) => void;
}) {
  return (
    <div role="group" aria-label={label} className={styles.tabs}>
      {tabs.map((tab) => (
        <TabItem
          key={tab.id}
          label={tab.count === undefined ? tab.label : `${tab.label} ${tab.count.toLocaleString("en-US")}`}
          active={tab.id === value}
          onPress={() => onChange(tab.id)}
        />
      ))}
    </div>
  );
}
