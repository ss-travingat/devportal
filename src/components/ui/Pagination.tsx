"use client";

import { Button, Text } from "@/design-system";
import styles from "./Pagination.module.css";

/** "1–25 of 240", with Previous and Next. Not drawn when everything fits on one page. */
export function Pagination({
  page,
  pageSize,
  total,
  onChange,
}: {
  /** From 1. */
  page: number;
  pageSize: number;
  total: number;
  onChange: (page: number) => void;
}) {
  const pages = Math.ceil(total / pageSize);
  if (pages <= 1) return null;
  const first = (page - 1) * pageSize + 1;
  return (
    <nav aria-label="Pages" className={styles.nav}>
      <Text variant="text-sm" color="color-white-400">
        {`${first.toLocaleString("en-US")}–${Math.min(page * pageSize, total).toLocaleString("en-US")} of ${total.toLocaleString("en-US")}`}
      </Text>
      <div className={styles.buttons}>
        <Button label="Previous" size="sm" variant="secondary" disabled={page <= 1} onPress={() => onChange(page - 1)} />
        <Button label="Next" size="sm" variant="secondary" disabled={page >= pages} onPress={() => onChange(page + 1)} />
      </div>
    </nav>
  );
}
