// @vitest-environment node
import { describe, expect, it } from "vitest";
import { docHeadings } from "@/components/ui/doc/headings";
import { loadChangelog } from "@/lib/changelog";
import { dateOnly } from "@/components/ui/dateTime";
import { countBy, entriesOf, formatReleased, matchRelease } from "@/lib/changelog-filter";
import { wrap } from "@/lib/copy-drawing";
import { loadDocs, parseDoc } from "@/lib/docs";
import { docParts, plainText, searchDocs, snippet } from "@/lib/docs-search";

const docs = loadDocs();
const { releases, unreleased } = loadChangelog();

describe("documents", () => {
  it("reads a description with a colon, and drops a title the page shows already", () => {
    expect(parseDoc("A", "---\ntitle: Media: the engine\ndescription: One: two\n---\n\n# Media: the engine\n\nText\n")).toMatchObject({ title: "Media: the engine", description: "One: two", category: "General", content: "Text" });
    expect(parseDoc("B", "# Another title\n\nText").content).toBe("# Another title\n\nText");
  });

  it("puts Architecture before the products and the runbook last", () => {
    expect([...new Set(docs.map((doc) => doc.category))]).toEqual(["Overview", "Architecture", "Product", "Operations"]);
  });

  const pages = new Map(docs.map((doc) => [`/tech-docs/${doc.slug}`, docHeadings(doc.content).map(({ id }) => id)]));
  const texts: [string, string, string[]][] = [
    ...docs.map((doc): [string, string, string[]] => [doc.slug, doc.content, pages.get(`/tech-docs/${doc.slug}`)!]),
    ...[unreleased, ...releases].map((release): [string, string, string[]] => [release.slug, [release.intro, ...release.sections.map((s) => s.intro), ...entriesOf(release).map((e) => e.body)].join("\n"), entriesOf(release).map((e) => e.id)]),
  ];
  it.each(texts)("every link in %s leads somewhere", (_, text, ownIds) => {
    const broken = [...text.matchAll(/\]\(((?:\/tech-docs|#)[^)\s]*)\)/g)].map(([, link]) => link).filter((link) => {
      const [page, id] = link.split("#");
      const ids = page ? pages.get(page) : ownIds;
      return !ids || (id && !ids.includes(id));
    });
    expect(broken).toEqual([]);
  });
});

describe("search inside the documents", () => {
  const parts = docParts(docs);

  it("reads Markdown as words", () => {
    expect(plainText("- **Restart** `redis` on [main](/tech-docs/Techstack)\n\n| A | B |\n| - | - |\n| 1 | x \\| y |\n\n```mermaid\ngraph LR\n```\n\n```bash\nls <dir>\n```")).toBe("Restart redis on main A B 1 x | y ls <dir>");
  });

  it("finds text under its heading, with a link that exists", () => {
    const found = searchDocs(docs, parts, "  WireGuard   DOWN ");
    const runbook = found.find(({ doc }) => doc.slug === "Runbook")!;
    expect(runbook.hits[0].heading).toMatch(/WireGuard down/);
    const ids = docHeadings(docs.find((doc) => doc.slug === "Runbook")!.content).map(({ id }) => id);
    for (const { id } of runbook.hits) expect(id === "" || ids.includes(id)).toBe(true);
  });

  it("puts a document with the words in its title first", () => {
    expect(searchDocs(docs, parts, "waitlist")[0].doc.slug).toBe("Waitlist");
  });

  it("finds nothing for words that are never together", () => expect(searchDocs(docs, parts, "redis zebra")).toEqual([]));

  it("cuts the text at whole words around the match", () => {
    const text = `${"before ".repeat(40)}needle ${"after ".repeat(60)}`.trim();
    const cut = snippet(text, ["needle"]);
    expect(cut).toMatch(/^… before .*needle after .* …$/);
    expect(cut.length).toBeLessThan(230);
    expect(snippet("short text", ["heading"])).toBe("short text");
  });
});

describe("changelog", () => {
  it("writes days and times one way", () => {
    expect(formatReleased("2026-12-24 01:55")).toBe("24 Dec 2026, 01:55 IST");
    expect(formatReleased("2026-12-24")).toBe("24 Dec 2026");
    expect([dateOnly(""), dateOnly("soon")]).toEqual(["", "soon"]);
  });

  it("filters by feature, type, repo and words", () => {
    const v03 = releases.find((release) => release.slug === "v0.3")!;
    const none = { q: "", tag: "", type: "", repo: "" };
    expect(matchRelease(v03, none)).toHaveLength(entriesOf(v03).length);
    expect(matchRelease(v03, { ...none, tag: "Reports" })!.every((entry) => entry.tags.includes("Reports"))).toBe(true);
    expect(matchRelease(v03, { ...none, q: "appeal removal" })!.map((entry) => entry.title)).toContain("Members can appeal a removal");
    expect(matchRelease(v03, { ...none, q: "zebra" })).toBeNull();
    expect(countBy(entriesOf(v03), (entry) => entry.tags)[0][1]).toBeGreaterThan(1);
  });
});

it("a copied diagram's words break where the box ends", () => {
  const fits = (text: string) => text.length <= 12;
  expect(wrap("2-hourly and nightly scans", fits)).toEqual(["2-hourly and", "nightly", "scans"]);
  expect(wrap("averyveryverylongword", fits)).toEqual(["averyveryverylongword"]);
});
