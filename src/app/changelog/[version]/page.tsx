import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Commits, Entry } from "@/components/changelog/parts";
import styles from "@/components/changelog/changelog.module.css";
import { DocLayout } from "@/components/docs/DocLayout";
import { DocText } from "@/components/ui/doc/DocText";
import { Text } from "@/design-system";
import { loadChangelog } from "@/lib/changelog";
import { formatReleased } from "@/lib/changelog-filter";
import type { Release } from "@/types/changelog";

type Props = { params: Promise<{ version: string }> };

export function generateStaticParams() {
  const { releases, unreleased } = loadChangelog();
  return [unreleased, ...releases].map(({ slug }) => ({ version: slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { version } = await params;
  return { title: `${version === "unreleased" ? "Unreleased" : version} - Changelog - Devportal` };
}

/** Not the id of a change, which can have the same words. */
const sectionId = (i: number) => `section-${i + 1}`;

async function ReleaseText({ params }: Props) {
  const { version } = await params;
  const { releases, unreleased } = loadChangelog();
  const waiting = version === "unreleased";
  const index = releases.findIndex(({ slug }) => slug === version);
  const release = waiting ? unreleased : releases[index];
  if (!release) notFound();
  const link = (label: string, to?: Release) => to && { href: `/changelog/${to.slug}`, label, title: to.version };

  return (
    <DocLayout
      back={{ href: waiting ? "/changelog?tab=unreleased" : "/changelog", label: "All releases" }}
      title={release.version}
      description={waiting ? "On main and the dev server, not in production yet." : formatReleased(release.released)}
      details={<Commits release={release} />}
      headings={release.sections.flatMap((section, i) => [
        { level: 2, text: section.name, id: sectionId(i) },
        ...section.entries.map(({ title, id }) => ({ level: 3, text: title, id })),
      ])}
      previous={index > 0 ? link("Newer", releases[index - 1]) : undefined}
      // For Unreleased (index -1) this is the latest release.
      next={link("Older", releases[index + 1])}
    >
      {release.intro && <DocText>{release.intro}</DocText>}
      {release.sections.length === 0 && <Text color="color-white-300">Nothing is waiting for the next release.</Text>}
      {release.sections.map((section, i) => (
        <section key={section.name} aria-labelledby={sectionId(i)} className={styles.section}>
          <Text as="h2" variant="h6">
            <span id={sectionId(i)} className={styles.anchor}>
              {section.name}
            </span>
          </Text>
          {section.intro && <DocText>{section.intro}</DocText>}
          {section.entries.map((entry) => (
            <Entry key={entry.id} entry={entry} unreleased={waiting}>
              <DocText>{entry.body}</DocText>
            </Entry>
          ))}
        </section>
      ))}
    </DocLayout>
  );
}

export default function ReleasePage({ params }: Props) {
  return (
    <Suspense>
      <ReleaseText params={params} />
    </Suspense>
  );
}
