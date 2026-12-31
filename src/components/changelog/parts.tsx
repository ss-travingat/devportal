"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { Tag, Text } from "@/design-system";
import { typeLabel } from "@/lib/changelog-filter";
import { REPOS, type ChangelogEntry, type Release } from "@/types/changelog";
import styles from "./changelog.module.css";

/** The parts of Travingat a change is about. Each leads to the other changes to it. */
export function Features({ tags, unreleased = false }: { tags: string[]; unreleased?: boolean }) {
  if (!tags.length) return null;
  return (
    <ul aria-label="Features" className={styles.features}>
      {tags.map((tag) => (
        <li key={tag}>
          <Link href={`/changelog?${unreleased ? "tab=unreleased&" : ""}tag=${encodeURIComponent(tag)}`}>{tag}</Link>
        </li>
      ))}
    </ul>
  );
}

/** Which commit of each repo went live. */
export function Commits({ release }: { release: Release }) {
  const repos = REPOS.filter((repo) => release.commits[repo]);
  if (!repos.length) return null;
  return (
    <ul aria-label="Released commits" className={styles.commits}>
      {repos.map((repo) => (
        <li key={repo}>
          {repo} <code>{release.commits[repo]}</code>
        </li>
      ))}
    </ul>
  );
}

/** One change in full. Its text comes as children. */
export function Entry({ entry, unreleased, as = "h3", children }: { entry: ChangelogEntry; unreleased?: boolean; as?: "h2" | "h3"; children: ReactNode }) {
  return (
    <article id={entry.id} className={styles.entry}>
      <div className={styles.entryTop}>
        <Text as={as} variant="text-lg" weight="semibold">
          {entry.title}
        </Text>
        <span className={styles.type}>
          <Tag label={typeLabel(entry.type)} size="sm" />
        </span>
      </div>
      {children}
      <Features tags={entry.tags} unreleased={unreleased} />
    </article>
  );
}
