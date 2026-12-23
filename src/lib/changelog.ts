import fs from 'fs';
import path from 'path';
import matter from 'gray-matter';
import type { ChangelogEntry, ChangelogSection, Release } from '@/types/changelog';

// Reads src/docs/changelog/*.md, one file per version. The format is described in
// the Runbook ("Add a release to the changelog"). Server only.
const CHANGELOG_DIR = path.join(process.cwd(), 'src', 'docs', 'changelog');

/** Splits Markdown on headings of one level: the text before the first, then [heading, text] pairs. */
function splitOn(markdown: string, marker: '## ' | '### '): { before: string; parts: [string, string][] } {
  const before: string[] = [];
  const parts: [string, string[]][] = [];
  let inCode = false;
  for (const line of markdown.split(/\r?\n/)) {
    if (line.startsWith('```')) inCode = !inCode;
    if (!inCode && line.startsWith(marker)) parts.push([line.slice(marker.length).trim(), []]);
    else (parts.at(-1)?.[1] ?? before).push(line);
  }
  return { before: before.join('\n').trim(), parts: parts.map(([h, l]) => [h, l.join('\n').trim()]) };
}

const slugify = (text: string) =>
  text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export function parseRelease(slug: string, raw: string): Release {
  const { data, content } = matter(raw);
  const { before, parts } = splitOn(content, '## ');
  const ids = new Set<string>();

  const sections = parts.map(([name, text]): ChangelogSection => {
    const { before: intro, parts: items } = splitOn(text, '### ');
    const entries = items.map(([heading, itemText]): ChangelogEntry => {
      const tagLine = itemText.match(/^Tags:(.*)$/m);
      const title = heading.replace(/`/g, '');
      const base = slugify(title);
      let id = base;
      for (let n = 2; ids.has(id); n++) id = `${base}-${n}`;
      ids.add(id);
      return {
        id,
        type: name,
        title,
        tags: tagLine ? tagLine[1].split(',').map((t) => t.trim()).filter(Boolean) : [],
        body: (tagLine ? itemText.replace(tagLine[0], '') : itemText).trim(),
      };
    });
    return { name, intro, entries };
  });

  const commits: Release['commits'] = {};
  if (data.backend) commits.Backend = String(data.backend);
  if (data.landing) commits.Landing = String(data.landing);
  if (data.admin) commits.Admin = String(data.admin);

  return {
    slug,
    version: String(data.version ?? slug),
    released: String(data.released ?? ''),
    summary: String(data.summary ?? ''),
    commits,
    intro: before,
    sections,
  };
}

/** Released versions, newest first, and what is waiting for the next one. */
export function loadChangelog(): { releases: Release[]; unreleased: Release } {
  const all = fs
    .readdirSync(CHANGELOG_DIR)
    .filter((f) => f.endsWith('.md'))
    .map((f) => parseRelease(f.replace(/\.md$/, ''), fs.readFileSync(path.join(CHANGELOG_DIR, f), 'utf-8')));
  return {
    releases: all
      .filter((r) => r.slug !== 'unreleased')
      .sort((a, b) => b.released.localeCompare(a.released)),
    unreleased: all.find((r) => r.slug === 'unreleased') ?? parseRelease('unreleased', '---\nversion: Unreleased\n---\n'),
  };
}
