"use client";

import { useEffect, useState } from "react";
import { Text } from "@/design-system";
import styles from "./Contents.module.css";
import type { DocHeading } from "./headings";

/** The headings of the document beside it. The one being read is marked. */
export function Contents({ headings }: { headings: DocHeading[] }) {
  const [current, setCurrent] = useState("");
  // Ids have no spaces, so this only changes when the headings do.
  const ids = headings.map((heading) => heading.id).join(" ");

  useEffect(() => {
    const parts = ids.split(" ").flatMap((id) => document.getElementById(id) ?? []);
    if (!parts.length) return;
    const watcher = new IntersectionObserver(
      (seen) => {
        const top = seen.find((entry) => entry.isIntersecting);
        if (top) setCurrent(top.target.id);
      },
      // Only the upper part of the screen counts as "being read".
      { rootMargin: "-10% 0px -80% 0px" },
    );
    parts.forEach((part) => watcher.observe(part));
    return () => watcher.disconnect();
  }, [ids]);

  if (!headings.length) return null;
  const highest = Math.min(...headings.map((heading) => heading.level));
  return (
    <nav aria-label="On this page" className={styles.contents}>
      <Text as="div" variant="text-sm" weight="medium" color="color-white-400">
        On this page
      </Text>
      <ul>
        {headings.map(({ id, text, level }) => (
          <li key={id} data-inner={level > highest}>
            <a href={`#${id}`} aria-current={id === current ? "location" : undefined} onClick={() => setCurrent(id)}>
              {text}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
