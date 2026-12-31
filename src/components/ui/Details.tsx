import { ExternalLink } from "lucide-react";
import type { ReactNode } from "react";
import { Text, TextLink } from "@/design-system";
import styles from "./Details.module.css";

/* What goes in a SidePanel: sections of rows, and the bar at its bottom. */

export function DetailSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={styles.section} aria-label={title}>
      <Text as="h3" variant="text-md" weight="semibold">
        {title}
      </Text>
      {children}
    </section>
  );
}

export const DetailRows = ({ children }: { children: ReactNode }) => <dl className={styles.rows}>{children}</dl>;

/** A name and its value. Without a value it says `none` in grey. */
export function DetailRow({ label, none = "Unknown", children }: { label: string; none?: string; children: ReactNode }) {
  const empty = children === null || children === undefined || children === "";
  return (
    <div className={styles.row}>
      <dt>{label}</dt>
      <dd>{empty ? <span className={styles.none}>{none}</span> : children}</dd>
    </div>
  );
}

export const DetailNote = ({ children }: { children: ReactNode }) => (
  <Text variant="text-sm" color="color-white-400">
    {children}
  </Text>
);

/** Links and small buttons under the rows. */
export const DetailLinks = ({ children }: { children: ReactNode }) => <div className={styles.links}>{children}</div>;

/** A link that opens in a new tab, and shows it. */
export const NewTabLink = ({ label, href }: { label: string; href: string }) => (
  <TextLink label={label} href={href} newTab iconEnd={<ExternalLink size={14} />} />
);

/** Said at the bottom of the panel: a toast would be hidden behind it. */
export interface Notice {
  text: string;
  error?: boolean;
}

/** The bottom of a SidePanel: what just happened, above the main actions. Null when there is neither. */
export function panelFooter(notice: Notice | null, buttons: ReactNode) {
  if (!notice && !buttons) return null;
  return (
    <div className={styles.footer}>
      {notice && (
        <div role={notice.error ? "alert" : "status"}>
          <Text variant="text-sm" color={notice.error ? "color-danger-300" : "color-white-200"}>
            {notice.text}
          </Text>
        </div>
      )}
      {buttons && <div className={styles.buttons}>{buttons}</div>}
    </div>
  );
}
