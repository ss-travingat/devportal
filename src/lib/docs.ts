import fs from "fs";
import path from "path";
import type { DocDetail, DocMeta } from "@/types/docs";
import { readingOrder } from "./docs-order";

// Reads src/docs/*.md. Server only.
const DOCS_DIR = path.join(process.cwd(), "src", "docs");

/** One document. Its values are plain text up to the end of the line: a description may have a colon in it, which YAML refuses. */
export function parseDoc(slug: string, raw: string): DocDetail {
  const [, head = "", body = raw] = /^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/.exec(raw) ?? [];
  const value: Record<string, string> = {};
  for (const line of head.split("\n")) {
    const colon = line.indexOf(":");
    if (colon > 0) value[line.slice(0, colon).trim()] = line.slice(colon + 1).trim();
  }
  const title = value.title || slug;
  // The page shows the title itself, so a text that starts with it again loses that line.
  const first = /^\s*#\s+(.+?)\s*(?:\r?\n|$)/.exec(body);
  return {
    slug,
    title,
    description: value.description || "",
    category: value.category || "General",
    author: value.author || "Unknown",
    updatedAt: value.updatedAt || "",
    content: (first?.[1] === title ? body.slice(first[0].length) : body).trim(),
  };
}

/** Every document, in reading order. */
export function loadDocs(): DocDetail[] {
  const docs = fs
    .readdirSync(DOCS_DIR)
    .filter((file) => file.endsWith(".md"))
    .sort()
    .map((file) => parseDoc(file.replace(/\.md$/, ""), fs.readFileSync(path.join(DOCS_DIR, file), "utf-8")));
  return readingOrder(docs);
}

/** A document without its text. */
export const docMeta = ({ slug, title, description, category, author, updatedAt }: DocMeta): DocMeta => ({ slug, title, description, category, author, updatedAt });
