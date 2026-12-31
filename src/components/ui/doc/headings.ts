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

/** Every heading in a Markdown text, with the ids DocText gives them. */
export function docHeadings(markdown: string): DocHeading[] {
  const id = idMaker();
  const headings: DocHeading[] = [];
  let fence = "";
  for (const line of markdown.split("\n")) {
    const mark = /^\s{0,3}(`{3,}|~{3,})/.exec(line)?.[1];
    if (mark) {
      if (!fence) fence = mark;
      else if (mark.startsWith(fence)) fence = "";
      continue;
    }
    // A "# comment" in a command is not a heading.
    const found = fence ? null : /^(#{1,6})\s+(.+?)\s*#*\s*$/.exec(line);
    if (!found) continue;
    const text = found[2].replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/`|\*\*/g, "");
    headings.push({ level: found[1].length, text, id: id(text) });
  }
  return headings;
}
