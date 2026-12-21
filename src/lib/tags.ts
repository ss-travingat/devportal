import { Subscription } from '@/types/subscription';

/** Offered in the form next to the tags already in use. */
const STARTER_TAGS = ['Hosting', 'Domains', 'AI', 'Design', 'Dev tools', 'Monitoring', 'Email & office'];

/** Every tag in use, A to Z. */
export function tagsInUse(subs: Subscription[]): string[] {
  return [...new Set(subs.flatMap((s) => s.tags ?? []))].sort((a, b) => a.localeCompare(b));
}

export function suggestedTags(subs: Subscription[]): string[] {
  const used = tagsInUse(subs);
  const known = new Set(used.map((t) => t.toLowerCase()));
  return [...used, ...STARTER_TAGS.filter((t) => !known.has(t.toLowerCase()))];
}

export interface TagGroup {
  tag: string | null; // null: services without a tag
  items: Subscription[];
}

/** Each service once, under its first tag. Groups A to Z, untagged last. */
export function groupByTag(subs: Subscription[]): TagGroup[] {
  const groups = new Map<string | null, Subscription[]>();
  for (const s of subs) {
    const tag = s.tags?.[0] ?? null;
    groups.set(tag, [...(groups.get(tag) ?? []), s]);
  }
  return [...groups]
    .map(([tag, items]) => ({ tag, items }))
    .sort((a, b) => (a.tag === null ? 1 : b.tag === null ? -1 : a.tag.localeCompare(b.tag)));
}
