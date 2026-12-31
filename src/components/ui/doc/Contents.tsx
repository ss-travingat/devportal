"use client";

import { useEffect, useRef, useState } from "react";
import { Text } from "@/design-system";
import styles from "./Contents.module.css";
import type { DocHeading } from "./headings";

/** The headings of the document beside it. The one being read is marked. */
export function Contents({ headings, titled = true }: { headings: DocHeading[]; /** Off where something around it says "On this page" already. */ titled?: boolean }) {
  const list = useRef<HTMLUListElement>(null);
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

  // A long list scrolls in its own column. Keep the marked one in sight there, without moving the page.
  useEffect(() => {
    const column = list.current?.closest("[data-scrolls]");
    const link = list.current?.querySelector(`a[href="#${current}"]`);
    if (!column || !link) return;
    const [box, row] = [column.getBoundingClientRect(), link.getBoundingClientRect()];
    if (row.top < box.top || row.bottom > box.bottom) column.scrollTop += row.top - box.top - box.height / 3;
  }, [current]);

  if (!headings.length) return null;
  const highest = Math.min(...headings.map((heading) => heading.level));
  return (
    <nav aria-label="On this page" className={styles.contents}>
      {titled && (
        <Text as="div" variant="text-sm" weight="medium" color="color-white-400">
          On this page
        </Text>
      )}
      <ul ref={list}>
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
