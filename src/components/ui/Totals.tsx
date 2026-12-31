import { Spinner, Text } from "@/design-system";
import styles from "./Totals.module.css";

export interface Total {
  label: string;
  /** undefined = still loading, null = it couldn't be loaded. */
  value: number | string | null | undefined;
}

/** Plain numbers in one box: three to a row, or six on wide screens. */
export function Totals({ items }: { items: Total[] }) {
  return (
    <dl className={`${styles.totals} ${items.length === 6 ? styles.six : ""}`}>
      {items.map(({ label, value }) => (
        <div key={label} className={styles.total}>
          <dt>
            <Text as="span" variant="text-sm" color="color-white-400">
              {label}
            </Text>
          </dt>
          <dd>
            {value === undefined ? (
              <Spinner size={20} color="color-white-400" label={`Loading ${label}`} />
            ) : (
              <Text as="span" variant="h6">
                {value === null ? "—" : value.toLocaleString("en-US")}
              </Text>
            )}
            {value === null && <span className="sr-only">Couldn&apos;t load</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}
