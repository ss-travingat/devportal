import Link from 'next/link';
import MarkdownViewer from '@/components/MarkdownViewer';
import { REPOS, type ChangelogEntry, type Release } from '@/types/changelog';

const TYPE_STYLE: Record<string, string> = {
  New: 'text-emerald-300 bg-emerald-500/10 border-emerald-500/30',
  Changed: 'text-sky-300 bg-sky-500/10 border-sky-500/30',
  Fixed: 'text-amber-300 bg-amber-500/10 border-amber-500/30',
  'Data changes on production': 'text-violet-300 bg-violet-500/10 border-violet-500/30',
};

/** Shorter names where the section heading is too long for a badge. */
export const typeLabel = (type: string) => (type === 'Data changes on production' ? 'Data' : type);

export function TypeBadge({ type }: { type: string }) {
  return (
    <span
      className={`inline-block shrink-0 whitespace-nowrap text-[11px] font-medium px-2 py-0.5 rounded-md border ${
        TYPE_STYLE[type] ?? 'text-zinc-300 bg-zinc-800/60 border-zinc-700/60'
      }`}
    >
      {typeLabel(type)}
    </span>
  );
}

const TAG = 'inline-block text-[11px] px-2 py-0.5 rounded-full border border-zinc-700/60 bg-zinc-800/40 text-white/70';

/** Feature tags. Each one opens the changelog filtered by it. */
export function Tags({ tags, unreleased = false }: { tags: string[]; unreleased?: boolean }) {
  return (
    <ul aria-label="Features" className="flex flex-wrap gap-1.5">
      {tags.map((tag) => (
        <li key={tag}>
          <Link
            href={`/changelog?${unreleased ? 'tab=unreleased&' : ''}tag=${encodeURIComponent(tag)}`}
            className={`${TAG} hover:text-white hover:border-zinc-500 transition-colors`}
          >
            {tag}
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function RepoCommits({ release }: { release: Release }) {
  return (
    <ul aria-label="Released commits" className="flex flex-wrap gap-1.5">
      {REPOS.filter((r) => release.commits[r]).map((repo) => (
        <li key={repo} className="text-[11px] px-2 py-0.5 rounded-md border border-zinc-800 bg-zinc-900/60 text-white/60">
          {repo} <span className="font-mono text-white/80">{release.commits[repo]}</span>
        </li>
      ))}
    </ul>
  );
}

/** "2026-12-24 01:55" -> "24 Dec 2026, 01:55 IST". */
export function formatReleased(released: string): string {
  const [date, time] = released.split(' ');
  const [y, m, d] = date.split('-').map(Number);
  const month = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m - 1];
  return month ? `${d} ${month} ${y}${time ? `, ${time} IST` : ''}` : released;
}

/** One change in full. */
export function EntryCard({ entry, unreleased }: { entry: ChangelogEntry; unreleased?: boolean }) {
  return (
    <article id={entry.id} className="scroll-mt-20 rounded-xl border border-zinc-800/60 bg-zinc-900/30 p-5 target:border-zinc-500">
      <div className="flex items-start justify-between gap-3 mb-2">
        <h3 className="min-w-0 text-[15px] font-semibold text-white break-words">{entry.title}</h3>
        <TypeBadge type={entry.type} />
      </div>
      <div className="[&_p:last-child]:mb-0 break-words">
        <MarkdownViewer content={entry.body} />
      </div>
      {entry.tags.length > 0 && (
        <div className="mt-4">
          <Tags tags={entry.tags} unreleased={unreleased} />
        </div>
      )}
    </article>
  );
}
