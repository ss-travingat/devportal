"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { EmptyState, ErrorState, LinkList, LinkRow, LoadingState, SearchField } from "@/components/ui";
import { dateOnly } from "@/components/ui/dateTime";
import { Button, Text, TextLink } from "@/design-system";
import { groupDocsByCategory } from "@/lib/docs-order";
import { searchDocs, searchWords, type DocHit, type DocPart } from "@/lib/docs-search";
import { useAddress, useSearchText } from "@/lib/use-address";
import type { DocMeta } from "@/types/docs";
import styles from "./docs.module.css";

/** The list of documents, and the search inside them. */
export function DocsIndex({ docs }: { docs: DocMeta[] }) {
  const { params, change } = useAddress();
  const q = params.get("q") ?? "";
  const [text, type] = useSearchText(q, (value) => change({ q: value }));
  const searching = searchWords(q).length > 0;
  const parts = useQuery({
    queryKey: ["doc-parts"],
    queryFn: async (): Promise<DocPart[]> => {
      const response = await fetch("/api/docs?parts=1");
      if (!response.ok) throw new Error(`The documents couldn't be loaded (${response.status})`);
      return response.json();
    },
    enabled: searching,
    // The documents only change with a new version of devportal.
    staleTime: Infinity,
  });

  return (
    <>
      <div className={styles.search}>
        <SearchField label="Search the tech docs" placeholder="Search titles and text" value={text} onChange={type} />
      </div>
      {!searching ? (
        <div className={styles.groups}>
          {[...groupDocsByCategory(docs)].map(([category, group]) => (
            <section key={category} aria-labelledby={`group-${category}`} className={styles.group}>
              <Text as="h2" variant="h7">
                <span id={`group-${category}`}>{category}</span>
              </Text>
              <LinkList>
                {group.map(({ slug, title, description, updatedAt }) => (
                  <LinkRow key={slug} href={`/tech-docs/${slug}`} title={title} what={description} detail={updatedAt && `Updated ${dateOnly(updatedAt)}`} />
                ))}
              </LinkList>
            </section>
          ))}
        </div>
      ) : parts.data ? (
        <Found docs={docs} parts={parts.data} q={q} onClear={() => type("")} />
      ) : parts.isError ? (
        <ErrorState title="The documents couldn't be searched" onRetry={() => parts.refetch()} retrying={parts.isFetching} />
      ) : (
        <LoadingState label="Searching" />
      )}
    </>
  );
}

function Found({ docs, parts, q, onClear }: { docs: DocMeta[]; parts: DocPart[]; q: string; onClear: () => void }) {
  const found = searchDocs(docs, parts, q);
  const words = searchWords(q);
  if (!found.length)
    return (
      <EmptyState title="Nothing matches this search" action={<Button label="Clear search" size="sm" variant="secondary" onPress={onClear} />}>
        Every word has to appear in the same document, under one heading.
      </EmptyState>
    );
  return (
    <div className={styles.groups}>
      <div role="status">
        <Text variant="text-sm" color="color-white-400">
          {`Found in ${found.length} ${found.length === 1 ? "document" : "documents"}`}
        </Text>
      </div>
      {found.map(({ doc, hits }) => (
        // A new search folds the longer lists again.
        <FoundDoc key={`${doc.slug} ${q}`} doc={doc} hits={hits} words={words} />
      ))}
    </div>
  );
}

const FIRST = 3;

function FoundDoc({ doc, hits, words }: { doc: DocMeta; hits: DocHit[]; words: string[] }) {
  const [all, setAll] = useState(false);
  const href = `/tech-docs/${doc.slug}`;
  return (
    <section className={styles.group}>
      <Text as="h2" variant="h7">
        <Link href={href} className={styles.title}>
          <Marked words={words}>{doc.title}</Marked>
        </Link>
      </Text>
      {hits.length === 0 ? (
        <Text variant="text-sm" color="color-white-400">
          <Marked words={words}>{doc.description}</Marked>
        </Text>
      ) : (
        <LinkList>
          {(all ? hits : hits.slice(0, FIRST)).map(({ id, heading, snippet }) => (
            <LinkRow
              key={id}
              href={id ? `${href}#${id}` : href}
              title={<Marked words={words}>{heading || "Introduction"}</Marked>}
              what={<Marked words={words}>{snippet}</Marked>}
            />
          ))}
        </LinkList>
      )}
      {!all && hits.length > FIRST && (
        <div>
          <TextLink label={`Show ${hits.length - FIRST} more in this document`} tone="soft" onPress={() => setAll(true)} />
        </div>
      )}
    </section>
  );
}

/** The words searched for, marked in a text. */
function Marked({ words, children }: { words: string[]; children: string }) {
  const any = new RegExp(`(${words.map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`, "gi");
  // Splitting on a group keeps what it matched, at the odd places.
  return children.split(any).map((part, i) => (i % 2 ? <mark key={i}>{part}</mark> : part));
}
