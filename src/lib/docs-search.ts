/** Search inside the tech docs. The browser gets the texts once, on the first search, and searches them itself. */
import { docSections } from "@/components/ui/doc/headings";
import type { DocDetail } from "@/types/docs";

/** The text under one heading, as plain words. */
export interface DocPart {
  slug: string;
  /** "" for what comes before the first heading. */
  heading: string;
  id: string;
  text: string;
}

export interface DocHit {
  heading: string;
  id: string;
  /** The words around the first match. */
  snippet: string;
}

/** Markdown without its marks. Diagrams are left out: their code reads as noise. */
export const plainText = (markdown: string) =>
  markdown
    .replace(/^\s*```mermaid\n[\s\S]*?^\s*```/gm, "")
    .replace(/^\s*(?:```|~~~).*$/gm, "")
    .replace(/^[\s|:-]+$/gm, "")
    .replace(/^\s*(?:>|[-*]|\d+\.)\s+/gm, "")
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\*\*|`/g, "")
    .replace(/<br\s*\/?>/g, " ")
    .replace(/\\\|/g, "\u0000")
    .replace(/\s*\|\s*/g, " ")
    .replaceAll("\u0000", "|")
    .replace(/\s+/g, " ")
    .trim();

export const docParts = (docs: DocDetail[]): DocPart[] =>
  docs.flatMap(({ slug, content }) => docSections(content).map(({ text, id, body }) => ({ slug, heading: text, id, text: plainText(body) })));

export const searchWords = (q: string) => [...new Set(q.toLowerCase().split(/\s+/).filter(Boolean))];

const AROUND = 70;

/** About two lines of the text, around the first of the words in it. */
export function snippet(text: string, words: string[]): string {
  const lower = text.toLowerCase();
  const at = Math.min(...words.map((word) => lower.indexOf(word)).filter((i) => i >= 0), text.length);
  // Without a match in the text (it is in the heading) it starts at the beginning.
  const middle = at === text.length ? 0 : at;
  let from = Math.max(0, middle - AROUND);
  let to = Math.min(text.length, middle + 2 * AROUND);
  // Whole words only.
  if (from > 0) from = text.indexOf(" ", from) + 1 || from;
  if (from > middle) from = middle;
  if (to < text.length) to = Math.max(text.lastIndexOf(" ", to), middle + 1);
  return `${from > 0 ? "… " : ""}${text.slice(from, to)}${to < text.length ? " …" : ""}`;
}

/**
 * The documents that match, best first, each with the places in it. Every word has to appear: in the document's title,
 * description or category, or together under one heading.
 */
export function searchDocs<Doc extends Omit<DocDetail, "content">>(docs: Doc[], parts: DocPart[], q: string): { doc: Doc; hits: DocHit[] }[] {
  const words = searchWords(q);
  const has = (...texts: string[]) => {
    const text = texts.join("\n").toLowerCase();
    return words.every((word) => text.includes(word));
  };
  const some = (text: string) => words.some((word) => text.toLowerCase().includes(word));
  return docs
    .flatMap((doc) => {
      const found = parts
        .filter((part) => part.slug === doc.slug)
        // The title counts too, so "runbook redis" finds Redis in the Runbook.
        .filter(({ heading, text }) => has(doc.title, heading, text) && (some(heading) || some(text)))
        .map(({ heading, id, text }) => ({ heading, id, snippet: snippet(text, words), inHeading: has(doc.title, heading) && some(heading) }))
        .sort((a, b) => Number(b.inHeading) - Number(a.inHeading));
      if (!found.length && !has(doc.title, doc.description, doc.category)) return [];
      const rank = has(doc.title) ? 2 : found.some((hit) => hit.inHeading) ? 1 : 0;
      return [{ doc, rank, hits: found.map(({ heading, id, snippet: words }) => ({ heading, id, snippet: words })) }];
    })
    .sort((a, b) => b.rank - a.rank)
    .map(({ doc, hits }) => ({ doc, hits }));
}
