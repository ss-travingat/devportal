"use client";

import Link from "next/link";
import { Text } from "@/design-system";
import { groupDocsByCategory } from "@/lib/docs-order";
import type { DocMeta } from "@/types/docs";
import styles from "./docs.module.css";

/** Every document, beside the open one. */
export function DocumentList({ docs, open }: { docs: DocMeta[]; open: string }) {
  return (
    <nav aria-label="All documents" className={styles.documents}>
      {[...groupDocsByCategory(docs)].map(([category, group]) => (
        <div key={category}>
          <Text as="div" variant="text-sm" weight="medium" color="color-white-400">
            {category}
          </Text>
          <ul>
            {group.map(({ slug, title }) => (
              <li key={slug}>
                <Link href={`/tech-docs/${slug}`} aria-current={slug === open ? "page" : undefined}>
                  {title}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}
