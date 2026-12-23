import type { ChangelogEntry, Release, Repo } from '@/types/changelog';

export interface ChangelogFilters {
  q: string;
  tag: string;
  type: string;
  repo: string;
}

export const entriesOf = (release: Release): ChangelogEntry[] => release.sections.flatMap((s) => s.entries);

/**
 * The entries of a release that match, or null when the release doesn't.
 * Every word searched for has to appear. When the words are all in the release's
 * own details (version, summary, commits), its entries aren't narrowed by them.
 */
export function matchRelease(release: Release, { q, tag, type, repo }: ChangelogFilters): ChangelogEntry[] | null {
  if (repo && !release.commits[repo as Repo]) return null;

  const picked = entriesOf(release).filter((e) => (!tag || e.tags.includes(tag)) && (!type || e.type === type));
  if ((tag || type) && picked.length === 0) return null;

  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return picked;
  const has = (...texts: string[]) => {
    const text = texts.join('\n').toLowerCase();
    return words.every((w) => text.includes(w));
  };

  const details = [release.version, release.released, release.summary, release.intro, ...release.sections.map((s) => s.intro)];
  if (has(...details)) return picked;
  const found = picked.filter((e) => has(release.version, e.title, e.type, e.body, ...e.tags));
  return found.length > 0 ? found : null;
}

/** Each value with how many entries have it, most used first. */
export function countBy(entries: ChangelogEntry[], values: (e: ChangelogEntry) => string[]): [string, number][] {
  const counts = new Map<string, number>();
  for (const e of entries) for (const v of values(e)) counts.set(v, (counts.get(v) ?? 0) + 1);
  return [...counts].sort(([a, x], [b, y]) => y - x || a.localeCompare(b));
}

/** Page numbers to show: first, last and the ones around the current page; 0 is a gap. */
export function pageList(page: number, pages: number): number[] {
  const shown = Array.from({ length: pages }, (_, i) => i + 1).filter(
    (n) => n === 1 || n === pages || Math.abs(n - page) <= 1
  );
  return shown.flatMap((n, i) => (i > 0 && n - shown[i - 1] > 1 ? [0, n] : [n]));
}
