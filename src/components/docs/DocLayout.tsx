"use client";

import { ArrowLeft, ArrowRight, ChevronDown } from "lucide-react";
import Link from "next/link";
import { useEffect, type ReactNode } from "react";
import { Page, PageHeader } from "@/components/ui";
import { Contents, type DocHeading } from "@/components/ui/doc";
import { Text } from "@/design-system";
import styles from "./docs.module.css";

interface Neighbour {
  href: string;
  /** Such as "Previous". */
  label: string;
  title: string;
}

/** A text to read: a tech doc or a release. Its contents stand beside it, or on small screens fold open above it. */
export function DocLayout({
  back,
  title,
  description,
  details,
  headings,
  beside,
  previous,
  next,
  children,
}: {
  back: { href: string; label: string };
  title: string;
  description?: string;
  /** Under the description: dates, commits. */
  details?: ReactNode;
  headings: DocHeading[];
  /** On wide screens only, to the left. */
  beside?: ReactNode;
  previous?: Neighbour;
  next?: Neighbour;
  children: ReactNode;
}) {
  useEffect(() => {
    // The text can arrive after the page has opened, too late for the browser's own jump to #a-heading.
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (id) document.getElementById(id)?.scrollIntoView();
  }, []);

  return (
    <div className="ds">
      <Page>
        <div className={styles.container}>
          <div className={styles.layout} data-beside={!!beside}>
            {beside && (
              <aside className={styles.beside} data-scrolls aria-label="Documents">
                {beside}
              </aside>
            )}
            <article className={styles.text}>
              <Link href={back.href} className={styles.quiet}>
                <ArrowLeft size={16} aria-hidden />
                {back.label}
              </Link>
              <div className={styles.top}>
                <PageHeader title={title} description={description} />
                {details}
              </div>
              {headings.length > 1 && (
                <details className={styles.fold}>
                  <summary>
                    On this page
                    <ChevronDown size={18} aria-hidden />
                  </summary>
                  <Contents headings={headings} titled={false} />
                </details>
              )}
              {children}
              {(previous || next) && (
                <nav aria-label={`${previous?.label ?? "First"} and ${next?.label.toLowerCase() ?? "last"}`} className={styles.neighbours}>
                  {previous && <NeighbourLink {...previous} />}
                  {next && <NeighbourLink {...next} forward />}
                </nav>
              )}
            </article>
            {headings.length > 1 && (
              <aside className={styles.contents} data-scrolls aria-label="Contents">
                <Contents headings={headings} />
              </aside>
            )}
          </div>
        </div>
      </Page>
    </div>
  );
}

function NeighbourLink({ href, label, title, forward = false }: Neighbour & { forward?: boolean }) {
  return (
    <Link href={href} className={styles.neighbour} data-forward={forward}>
      <span className={styles.direction}>
        {!forward && <ArrowLeft size={16} aria-hidden />}
        {label}
        {forward && <ArrowRight size={16} aria-hidden />}
      </span>
      <Text as="span" variant="text-md" weight="medium" lines={2}>
        {title}
      </Text>
    </Link>
  );
}
