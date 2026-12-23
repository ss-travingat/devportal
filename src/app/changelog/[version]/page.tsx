import type { Metadata } from 'next';
import { Suspense } from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import MarkdownViewer from '@/components/MarkdownViewer';
import ScrollToHash from '@/components/changelog/ScrollToHash';
import { EntryCard, RepoCommits, formatReleased } from '@/components/changelog/parts';
import { loadChangelog } from '@/lib/changelog';

type Props = { params: Promise<{ version: string }> };

export function generateStaticParams() {
  const { releases, unreleased } = loadChangelog();
  return [unreleased, ...releases].map((r) => ({ version: r.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { version } = await params;
  return { title: `${version === 'unreleased' ? 'Unreleased' : version} - Changelog - Devportal` };
}

async function ReleaseContent({ params }: Props) {
  const { version } = await params;
  const { releases, unreleased } = loadChangelog();
  const index = releases.findIndex((r) => r.slug === version);
  const isUnreleased = version === 'unreleased';
  const release = isUnreleased ? unreleased : releases[index];
  if (!release) notFound();

  const newer = index > 0 ? releases[index - 1] : undefined;
  const older = releases[index + 1]; // for Unreleased (index -1) this is the latest release

  return (
    <>
      <ScrollToHash />
      <h1 className="text-[22px] font-bold tracking-tight text-white">{release.version}</h1>
      <p className="text-[13px] text-white/60 mt-1 mb-3">
        {isUnreleased ? 'On main and the dev server, not yet in production.' : formatReleased(release.released)}
      </p>
      <RepoCommits release={release} />
      {release.intro && (
        <div className="mt-5">
          <MarkdownViewer content={release.intro} />
        </div>
      )}
      {release.sections.length === 0 && (
        <p className="mt-6 text-[13px] text-white/60">Nothing is waiting for the next release.</p>
      )}

      {release.sections.map((section) => (
        <section key={section.name} className="mt-8">
          <h2 className="text-[17px] font-semibold text-white mb-3">{section.name}</h2>
          {section.intro && <MarkdownViewer content={section.intro} />}
          <div className="space-y-4">
            {section.entries.map((entry) => (
              <EntryCard key={entry.id} entry={entry} unreleased={isUnreleased} />
            ))}
          </div>
        </section>
      ))}

      <nav aria-label="Other releases" className="flex justify-between gap-4 mt-10 pt-5 border-t border-zinc-800/60 text-[13px]">
        {newer ? (
          <Link href={`/changelog/${newer.slug}`} className="inline-flex items-center gap-1.5 text-white/70 hover:text-white">
            <ArrowLeft className="w-3.5 h-3.5" /> Newer: {newer.version}
          </Link>
        ) : (
          <span />
        )}
        {older && (
          <Link href={`/changelog/${older.slug}`} className="inline-flex items-center gap-1.5 text-white/70 hover:text-white">
            Older: {older.version} <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        )}
      </nav>
    </>
  );
}

export default function ReleasePage({ params }: Props) {
  return (
    <div className="px-4 sm:px-8 py-8 max-w-[900px] w-full">
      <Suspense fallback={<p className="py-16 text-center text-white/40 text-[13px]">Loading release...</p>}>
        <ReleaseContent params={params} />
      </Suspense>
    </div>
  );
}
