import { Tag } from "@/design-system";
import type { Status } from "./status";
import styles from "./StatusTag.module.css";

/** A status: the design system's Tag with a dot in the colour of what it means. The words always say it too. */
export function StatusTag({ status, size = "sm" }: { status: Status; size?: "sm" | "md" }) {
  return <Tag label={status.label} size={size} iconStart={<span className={`${styles.dot} ${styles[status.tone]}`} />} />;
}
