import { ChevronRight, type LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Text } from "@/design-system";
import styles from "./LinkList.module.css";

/** Rows that each lead to a page. */
export const LinkList = ({ children }: { children: ReactNode }) => <ul className={styles.list}>{children}</ul>;

export function LinkRow({
  href,
  icon: Icon,
  title,
  what,
  detail,
  end,
}: {
  href: string;
  icon?: LucideIcon;
  title: ReactNode;
  /** What is behind it. Cut off after two lines. */
  what?: ReactNode;
  /** A last, short line, such as a date. */
  detail?: string | null;
  /** At the end of the row, before the arrow. */
  end?: ReactNode;
}) {
  return (
    <li>
      <Link href={href} className={styles.row}>
        {Icon && <Icon size={20} className={styles.icon} aria-hidden />}
        <span className={styles.words}>
          <Text as="span" variant="text-md" weight="medium">
            {title}
          </Text>
          {what && (
            <Text as="span" variant="text-sm" color="color-white-400" lines={2}>
              {what}
            </Text>
          )}
          {detail && (
            <Text as="span" variant="text-sm" color="color-white-400">
              {detail}
            </Text>
          )}
        </span>
        {end}
        <ChevronRight size={18} className={styles.icon} aria-hidden />
      </Link>
    </li>
  );
}
