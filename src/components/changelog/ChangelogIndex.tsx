'use client';

import { useEffect, useMemo, useRef } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowRight, ChevronLeft, ChevronRight, Search, X } from 'lucide-react';
import MarkdownViewer from '@/components/MarkdownViewer';
import { countBy, entriesOf, matchRelease, pageList } from '@/lib/changelog-filter';
import { REPOS, type ChangelogEntry, type Release } from '@/types/changelog';
import { EntryCard, RepoCommits, Tags, TypeBadge, formatReleased, typeLabel } from './parts';

const RELEASES_PER_PAGE = 5;
const CHANGES_PER_PAGE = 10; // Unreleased tab

const FIELD =
  'h-10 text-[13px] bg-zinc-900/60 border border-zinc-800 rounded-lg text-zinc-200 focus:outline-none focus:border-zinc-600 focus:ring-1 focus:ring-zinc-700/50 transition-colors';

/** The tab, search, filters and page all live in the URL, so any view can be linked to. */
export default function ChangelogIndex({ releases, unreleased }: { releases: Release[]; unreleased: Release }) {
  const params = useSearchParams();
  const isUnreleased = params.get('tab') === 'unreleased';
  const q = params.get('q') ?? '';
  const tag = params.get('tag') ?? '';
  const type = params.get('type') ?? '';
  const repo = isUnreleased ? '' : (params.get('repo') ?? '');
  const filtering = Boolean(q.trim() || tag || type || repo);

  // The box keeps its own text while typing; it follows the URL otherwise (links, Clear).
  const searchRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const input = searchRef.current;
    if (input && document.activeElement !== input) input.value = q;
  }, [q]);

  const setParams = (changes: Record<string, string>) => {
    const next = new URLSearchParams(window.location.search);
    if (!('page' in changes)) next.delete('page'); // a new filter starts at page 1
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    const query = next.toString();
    window.history.replaceState(null, '', query ? `?${query}` : window.location.pathname);
  };

  const clear = () => {
    if (searchRef.current) searchRef.current.value = '';
    setParams({ q: '', tag: '', type: '', repo: '' });
  };

  const tabEntries = useMemo(
    () => (isUnreleased ? entriesOf(unreleased) : releases.flatMap(entriesOf)),
    [isUnreleased, releases, unreleased]
  );
  const tagCounts = useMemo(() => countBy(tabEntries, (e) => e.tags), [tabEntries]);
  const typeCounts = useMemo(() => countBy(tabEntries, (e) => [e.type]), [tabEntries]);

  const filters = { q, tag, type, repo };
  const found: { release: Release; entries: ChangelogEntry[] }[] = isUnreleased
    ? []
    : releases.flatMap((release) => {
        const entries = matchRelease(release, filters);
        return entries ? [{ release, entries }] : [];
      });
  const waiting = isUnreleased ? (matchRelease(unreleased, filters) ?? []) : [];

  const total = isUnreleased ? waiting.length : found.length;
  const perPage = isUnreleased ? CHANGES_PER_PAGE : RELEASES_PER_PAGE;
  const pages = Math.max(1, Math.ceil(total / perPage));
  const page = Math.min(pages, Math.max(1, Math.floor(Number(params.get('page'))) || 1));
  const start = (page - 1) * perPage;
  const noun = isUnreleased ? 'change' : 'release';

  const goTo = (n: number) => {
    setParams({ page: n > 1 ? String(n) : '' });
    window.scrollTo({ top: 0 });
  };

  const tabs = [
    { href: '/changelog', label: 'Releases', count: releases.length, active: !isUnreleased },
    { href: '/changelog?tab=unreleased', label: 'Unreleased', count: entriesOf(unreleased).length, active: isUnreleased },
  ];

  return (
    <>
      <nav aria-label="Changelog views" className="flex gap-6 border-b border-zinc-800 mb-6">
        {tabs.map((t) => (
          <Link
            key={t.label}
            href={t.href}
            aria-current={t.active ? 'page' : undefined}
            className={`-mb-px pb-3 text-[13px] font-medium border-b-2 transition-colors ${
              t.active ? 'border-white text-white' : 'border-transparent text-white/50 hover:text-white'
            }`}
          >
            {t.label} <span className="ml-1 text-[11px] text-white/50">{t.count}</span>
          </Link>
        ))}
      </nav>

      <div className="flex flex-wrap gap-3 mb-4">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-white/40 pointer-events-none" />
          <input
            ref={searchRef}
            type="search"
            defaultValue={q}
            onChange={(e) => setParams({ q: e.target.value })}
            aria-label="Search the changelog"
            placeholder={isUnreleased ? 'Search changes...' : 'Search versions, changes, commits...'}
            className={`${FIELD} w-full pl-9 pr-3 placeholder-zinc-500`}
          />
        </div>
        <select aria-label="Type of change" value={type} onChange={(e) => setParams({ type: e.target.value })} className={`${FIELD} px-3`}>
          <option value="">All types</option>
          {typeCounts.map(([name, count]) => (
            <option key={name} value={name}>
              {typeLabel(name)} ({count})
            </option>
          ))}
          {type && !typeCounts.some(([name]) => name === type) && <option value={type}>{typeLabel(type)} (0)</option>}
        </select>
        {!isUnreleased && (
          <select aria-label="Repository" value={repo} onChange={(e) => setParams({ repo: e.target.value })} className={`${FIELD} px-3`}>
            <option value="">All repos</option>
            {REPOS.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
        )}
      </div>

      {(tagCounts.length > 0 || tag) && (
        <div role="group" aria-label="Filter by feature" className="flex flex-wrap gap-1.5 mb-6">
          {(tag && !tagCounts.some(([name]) => name === tag) ? [...tagCounts, [tag, 0] as const] : tagCounts).map(([name, count]) => (
            <button
              key={name}
              type="button"
              aria-pressed={name === tag}
              onClick={() => setParams({ tag: name === tag ? '' : name })}
              className={`text-[12px] px-2.5 py-1 rounded-full border transition-colors cursor-pointer ${
                name === tag
                  ? 'bg-white text-black border-white'
                  : 'border-zinc-700/60 bg-zinc-800/40 text-white/70 hover:text-white hover:border-zinc-500'
              }`}
            >
              {name} <span className="opacity-60">{count}</span>
            </button>
          ))}
        </div>
      )}

      <div className="flex items-center justify-between gap-3 min-h-7 mb-3 text-[12px] text-white/50">
        <p aria-live="polite">
          {total === 0 ? `No ${noun}s` : `Showing ${start + 1}–${Math.min(start + perPage, total)} of ${total} ${noun}${total === 1 ? '' : 's'}`}
        </p>
        {filtering && (
          <button type="button" onClick={clear} className="inline-flex items-center gap-1 py-1 text-white/70 hover:text-white cursor-pointer">
            <X className="w-3.5 h-3.5" /> Clear filters
          </button>
        )}
      </div>

      {total === 0 && (
        <p className="py-16 text-center text-[13px] text-white/50 border border-dashed border-zinc-800 rounded-xl">
          {filtering ? 'Nothing matches this search.' : 'Nothing is waiting for the next release.'}
        </p>
      )}

      <div className="space-y-4">
        {found.slice(start, start + perPage).map(({ release, entries }) => (
          <ReleaseCard key={release.slug} release={release} entries={entries} />
        ))}
        {waiting.slice(start, start + perPage).map((entry) => (
          <EntryCard key={entry.id} entry={entry} unreleased />
        ))}
      </div>

      {isUnreleased && total > 0 && (
        <Link href="/changelog/unreleased" className="inline-flex items-center gap-1.5 mt-5 text-[13px] font-medium text-white/80 hover:text-white">
          Open as one page, with commits <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      )}

      {total > 0 && (
        <nav aria-label="Pages" className="flex items-center justify-center gap-1 mt-8">
          <PageButton label="Previous page" disabled={page === 1} onClick={() => goTo(page - 1)}>
            <ChevronLeft className="w-4 h-4" />
          </PageButton>
          {pageList(page, pages).map((n, i) =>
            n === 0 ? (
              <span key={`gap-${i}`} className="w-6 text-center text-white/40">
                …
              </span>
            ) : (
              <PageButton key={n} label={`Page ${n}`} current={n === page} onClick={() => goTo(n)}>
                {n}
              </PageButton>
            )
          )}
          <PageButton label="Next page" disabled={page === pages} onClick={() => goTo(page + 1)}>
            <ChevronRight className="w-4 h-4" />
          </PageButton>
        </nav>
      )}
    </>
  );
}

function PageButton({
  label,
  current = false,
  disabled = false,
  onClick,
  children,
}: {
  label: string;
  current?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-current={current ? 'page' : undefined}
      disabled={disabled}
      onClick={onClick}
      className={`min-w-9 h-9 px-2 inline-flex items-center justify-center rounded-md text-[13px] transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-default ${
        current ? 'bg-zinc-800 text-white font-medium' : 'text-white/60 enabled:hover:text-white enabled:hover:bg-zinc-800/50'
      }`}
    >
      {children}
    </button>
  );
}

function ReleaseCard({ release, entries }: { release: Release; entries: ChangelogEntry[] }) {
  const href = `/changelog/${release.slug}`;
  const hidden = entriesOf(release).length - entries.length;
  return (
    <article className="rounded-xl border border-zinc-800/60 bg-zinc-900/30 p-5">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 className="text-[16px] font-semibold text-white">
          <Link href={href} className="hover:underline underline-offset-4">
            {release.version}
          </Link>
        </h2>
        <span className="text-[12px] text-white/50">{formatReleased(release.released)}</span>
      </div>
      <div className="mt-1 mb-3 [&_p]:mb-0">
        <MarkdownViewer content={release.summary} />
      </div>
      <RepoCommits release={release} />

      {entries.length > 0 && (
        <ul className="mt-4 border-t border-zinc-800/60 divide-y divide-zinc-800/60">
          {entries.map((entry) => (
            <li key={entry.id} className="py-3 flex flex-col gap-2">
              <div className="flex items-start justify-between gap-3">
                <Link href={`${href}#${entry.id}`} className="min-w-0 break-words text-[13px] text-zinc-200 hover:text-white hover:underline underline-offset-4">
                  {entry.title}
                </Link>
                <TypeBadge type={entry.type} />
              </div>
              <Tags tags={entry.tags} />
            </li>
          ))}
        </ul>
      )}
      <Link href={href} className="inline-flex items-center gap-1.5 mt-3 text-[12px] font-medium text-white/70 hover:text-white">
        Full release notes{hidden > 0 && ` (${hidden} more change${hidden === 1 ? '' : 's'})`} <ArrowRight className="w-3.5 h-3.5" />
      </Link>
    </article>
  );
}
