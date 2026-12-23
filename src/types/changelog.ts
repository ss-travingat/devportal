export const REPOS = ['Backend', 'Landing', 'Admin'] as const;
export type Repo = (typeof REPOS)[number];

export interface ChangelogEntry {
  id: string; // anchor on the release page
  type: string; // the "## " section it is under: New, Changed, Fixed...
  title: string;
  tags: string[];
  body: string; // Markdown
}

export interface ChangelogSection {
  name: string;
  intro: string; // Markdown that isn't part of an entry, e.g. the commits table
  entries: ChangelogEntry[];
}

export interface Release {
  slug: string; // "v0.1.4", or "unreleased"
  version: string;
  released: string; // "2026-12-24 01:55" (IST), empty when unreleased
  summary: string;
  commits: Partial<Record<Repo, string>>; // the released commit of each repo that changed
  intro: string;
  sections: ChangelogSection[];
}
