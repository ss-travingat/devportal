/** A heading of a document, for its contents list. */
export interface DocHeading {
  level: number;
  text: string;
  /** What a link to it ends with: #id. */
  id: string;
}

export const slugify = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^\w\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");

/** Gives every heading of one document its own id: a second "Checks" becomes "checks-2". */
export function idMaker() {
  const used = new Map<string, number>();
  return (text: string) => {
    const slug = slugify(text);
    const times = (used.get(slug) ?? 0) + 1;
    used.set(slug, times);
    return times === 1 ? slug : `${slug}-${times}`;
  };
}

/** A heading with the text under it, up to the next heading. */
export interface DocSection extends DocHeading {
  body: string;
}

/** A Markdown text cut at its headings. What comes before the first one has level 0 and no id. */
export function docSections(markdown: string): DocSection[] {
  const id = idMaker();
  const sections = [{ level: 0, text: "", id: "", lines: [] as string[] }];
  let fence = "";
  for (const line of markdown.split("\n")) {
    const mark = /^\s{0,3}(`{3,}|~{3,})/.exec(line)?.[1];
    if (mark) {
      if (!fence) fence = mark;
      else if (mark.startsWith(fence)) fence = "";
    }
    // A "# comment" in a command is not a heading.
    const found = fence || mark ? null : /^(#{1,6})\s+(.+?)\s*#*\s*$/.exec(line);
    if (found) {
      const text = found[2].replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/`|\*\*/g, "");
      sections.push({ level: found[1].length, text, id: id(text), lines: [] });
    } else sections[sections.length - 1].lines.push(line);
  }
  return sections.map(({ lines, ...heading }) => ({ ...heading, body: lines.join("\n").trim() }));
}

/** Every heading in a Markdown text, with the ids DocText gives them. */
export const docHeadings = (markdown: string): DocHeading[] =>
  docSections(markdown)
    .slice(1)
    .map(({ level, text, id }) => ({ level, text, id }));
