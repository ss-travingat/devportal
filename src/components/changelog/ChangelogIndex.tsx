"use client";

import Link from "next/link";
import { useMemo } from "react";
import { EmptyState, FilterTabs, Pagination, SearchField, Select } from "@/components/ui";
import { DocText } from "@/components/ui/doc";
import { Button, Tag, Text, TextLink } from "@/design-system";
import { countBy, entriesOf, formatReleased, matchRelease, typeLabel } from "@/lib/changelog-filter";
import { useAddress, useSearchText } from "@/lib/use-address";
import { REPOS, type ChangelogEntry, type Release } from "@/types/changelog";
import { Commits, Entry, Features } from "./parts";
import styles from "./changelog.module.css";

const RELEASES_PER_PAGE = 5;
const CHANGES_PER_PAGE = 10;

/** "Photos (14)". One that is only in the address, such as from an old link, shows too. */
const options = (all: string, counts: [string, number][], picked: string, name = (value: string) => value) => [
  { value: "", label: all },
  ...(picked && !counts.some(([value]) => value === picked) ? [...counts, [picked, 0] as const] : counts).map(([value, count]) => ({
    value,
    label: `${name(value)} (${count})`,
  })),
];

/** The tab, search, filters and page all live in the address, so any view can be linked to. */
export function ChangelogIndex({ releases, unreleased }: { releases: Release[]; unreleased: Release }) {
  const { params, change } = useAddress();
  const waiting = params.get("tab") === "unreleased";
  const get = (name: string) => params.get(name) ?? "";
  const filters = { q: get("q"), tag: get("tag"), type: get("type"), repo: waiting ? "" : get("repo") };
  const filtering = Boolean(filters.q.trim() || filters.tag || filters.type || filters.repo);
  const [text, type] = useSearchText(filters.q, (q) => change({ q }));

  const entries = useMemo(() => (waiting ? entriesOf(unreleased) : releases.flatMap(entriesOf)), [waiting, releases, unreleased]);
  const tags = useMemo(() => countBy(entries, (entry) => entry.tags), [entries]);
  const types = useMemo(() => countBy(entries, (entry) => [entry.type]), [entries]);

  const found = waiting
    ? []
    : releases.flatMap((release) => {
        const matching = matchRelease(release, filters);
        return matching ? [{ release, matching }] : [];
      });
  const changes = waiting ? (matchRelease(unreleased, filters) ?? []) : [];

  const total = waiting ? changes.length : found.length;
  const pageSize = waiting ? CHANGES_PER_PAGE : RELEASES_PER_PAGE;
  const page = Math.min(Math.max(1, Math.ceil(total / pageSize)), Math.max(1, Math.floor(Number(get("page"))) || 1));
  const onPage = <T,>(all: T[]) => all.slice((page - 1) * pageSize, page * pageSize);
  const noun = `${waiting ? "change" : "release"}${total === 1 ? "" : "s"}`;
  const clear = () => {
    type("");
    change({ q: "", tag: "", type: "", repo: "" });
  };

  return (
    <>
      <FilterTabs
        label="Released or not"
        tabs={[
          { id: "releases", label: "Releases", count: releases.length },
          { id: "unreleased", label: "Unreleased", count: entriesOf(unreleased).length },
        ]}
        value={waiting ? "unreleased" : "releases"}
        onChange={(tab) => {
          type("");
          change({ tab: tab === "unreleased" ? tab : "", q: "", tag: "", type: "", repo: "" });
        }}
      />
      <div className={styles.filters}>
        <SearchField label="Search the changelog" placeholder={waiting ? "Search changes" : "Search versions, changes and commits"} value={text} onChange={type} />
        <Select label="Feature" labelHidden value={filters.tag} options={options("All features", tags, filters.tag)} onChange={(e) => change({ tag: e.target.value })} />
        <Select label="Type of change" labelHidden value={filters.type} options={options("All types", types, filters.type, typeLabel)} onChange={(e) => change({ type: e.target.value })} />
        {!waiting && (
          <Select
            label="Repo"
            labelHidden
            value={filters.repo}
            options={[{ value: "", label: "All repos" }, ...REPOS.map((repo) => ({ value: repo, label: repo }))]}
            onChange={(e) => change({ repo: e.target.value })}
          />
        )}
      </div>

      <div className={styles.count}>
        <div role="status">
          {(filtering || total > 0) && (
            <Text variant="text-sm" color="color-white-400">
              {`${total} ${noun}${filtering ? " found" : ""}`}
            </Text>
          )}
        </div>
        {filtering && total > 0 && <TextLink label="Clear filters" tone="soft" onPress={clear} />}
      </div>

      {total === 0 &&
        (filtering ? (
          <EmptyState title="Nothing matches these filters" action={<Button label="Clear filters" size="sm" variant="secondary" onPress={clear} />} />
        ) : (
          <EmptyState title="Nothing is waiting for the next release" />
        ))}

      <div className={styles.list}>
        {onPage(found).map(({ release, matching }) => (
          <ReleaseCard key={release.slug} release={release} entries={matching} />
        ))}
        {onPage(changes).map((entry) => (
          <Entry key={entry.id} entry={entry} unreleased as="h2">
            <DocText>{entry.body}</DocText>
          </Entry>
        ))}
      </div>

      <Pagination
        page={page}
        pageSize={pageSize}
        total={total}
        onChange={(to) => {
          change({ page: to > 1 ? String(to) : "" });
          window.scrollTo({ top: 0 });
        }}
      />
      {waiting && total > 0 && (
        <p className={styles.more}>
          <Link href="/changelog/unreleased" className={styles.link}>
            Read them on one page, with their commits
          </Link>
        </p>
      )}
    </>
  );
}

function ReleaseCard({ release, entries }: { release: Release; entries: ChangelogEntry[] }) {
  const href = `/changelog/${release.slug}`;
  const hidden = entriesOf(release).length - entries.length;
  return (
    <article className={styles.release}>
      <div className={styles.releaseTop}>
        <Text as="h2" variant="h7">
          <Link href={href} className={styles.link}>
            {release.version}
          </Link>
        </Text>
        <Text as="span" variant="text-sm" color="color-white-400">
          {formatReleased(release.released)}
        </Text>
      </div>
      {release.summary && <DocText>{release.summary}</DocText>}
      <Commits release={release} />
      {entries.length > 0 && (
        <ul className={styles.changes}>
          {entries.map((entry) => (
            <li key={entry.id}>
              <div className={styles.change}>
                <Text variant="text-md">
                  <Link href={`${href}#${entry.id}`} className={styles.link}>
                    {entry.title}
                  </Link>
                </Text>
                <Features tags={entry.tags} />
              </div>
              <span className={styles.type}>
                <Tag label={typeLabel(entry.type)} size="sm" />
              </span>
            </li>
          ))}
        </ul>
      )}
      <Text variant="text-sm" weight="medium">
        <Link href={href} className={styles.link}>
          {`Read ${release.version} in full${hidden > 0 ? ` (${hidden} more ${hidden === 1 ? "change" : "changes"})` : ""}`}
        </Link>
      </Text>
    </article>
  );
}
