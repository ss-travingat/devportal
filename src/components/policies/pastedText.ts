// Text copied from Google Docs, Word or a web page comes with its looks as HTML. This turns it into the Markdown the
// texts are kept in: headings, lists, bold, links and tables. Everything else becomes plain words.

const squeeze = (text: string) => text.replace(/[\s\u00a0]+/g, " ");

const isBold = (element: HTMLElement) => {
  const weight = element.style.fontWeight;
  // Google Docs puts everything inside <b style="font-weight:normal">.
  if (weight) return weight === "bold" || Number(weight) >= 600;
  return /^(B|STRONG)$/.test(element.tagName);
};

function words(node: Node, bold = false): string {
  if (node.nodeType === Node.TEXT_NODE) return squeeze(node.textContent ?? "");
  if (!(node instanceof HTMLElement) || /^(STYLE|SCRIPT|UL|OL|TABLE)$/.test(node.tagName)) return "";
  if (node.tagName === "BR") return "\n";
  const thick = !bold && isBold(node);
  const inside = [...node.childNodes].map((child) => words(child, bold || thick)).join("");
  // The spaces go outside the marks: "**Limits. **" isn't bold in Markdown.
  const [, before, text, after] = /^(\s*)([^]*?)(\s*)$/.exec(inside)!;
  if (!text) return inside;
  const href = node.tagName === "A" ? node.getAttribute("href") : null;
  const linked = href && /^(https?:|mailto:|\/)/.test(href) && href !== text ? `[${text}](${href})` : text;
  return `${before}${thick ? `**${linked}**` : linked}${after}`;
}

const line = (element: Node, bold = false) =>
  words(element, bold)
    // Two bold parts next to each other are one.
    .replaceAll("****", "")
    .split("\n")
    .map((part) => part.trim())
    .filter(Boolean)
    .join("\n\n");

const BLOCKS = "p,div,h1,h2,h3,h4,h5,h6,ul,ol,table,section,article,blockquote,main,header,footer";

function blocks(parent: Element, out: string[]) {
  let loose: Node[] = [];
  const flush = () => {
    const holder = document.createElement("span");
    holder.append(...loose.map((node) => node.cloneNode(true)));
    const text = line(holder);
    if (text) out.push(text);
    loose = [];
  };
  for (const node of [...parent.childNodes]) {
    if (!(node instanceof HTMLElement) || !(node.matches(BLOCKS) || node.querySelector(BLOCKS))) {
      loose.push(node);
      continue;
    }
    flush();
    const level = /^H([1-6])$/.exec(node.tagName)?.[1];
    if (level) {
      const text = line(node, true).replace(/\s+/g, " ");
      if (text) out.push(`${"#".repeat(Math.min(3, Math.max(2, Number(level))))} ${text}`);
    } else if (/^[UO]L$/.test(node.tagName)) out.push(list(node, ""));
    else if (node.tagName === "TABLE") out.push(table(node as HTMLTableElement));
    else if (/MsoList/.test(node.className)) {
      // Word's lists are paragraphs that start with a drawn dot or number.
      const text = line(node).replace(/^(?:[·•o§-]|(\d+)[.)])\s*/, (_, number) => (number ? `${number}. ` : "- "));
      const before = out.at(-1);
      if (before && /^(- |\d+\. )/.test(before)) out[out.length - 1] = `${before}\n${text}`;
      else out.push(text);
    } else if (node.querySelector(BLOCKS)) blocks(node, out);
    else {
      const text = line(node);
      if (text) out.push(text);
    }
  }
  flush();
}

function list(element: Element, indent: string): string {
  let number = 0;
  return [...element.children]
    .flatMap((item) => {
      // Google Docs puts a list in a list beside its item, not inside it.
      if (/^[UO]L$/.test(item.tagName)) return [list(item, `${indent}  `)];
      const mark = element.tagName === "OL" ? `${(number += 1)}.` : "-";
      const text = line(item).replace(/\n+/g, " ");
      const inner = [...item.children].filter((child) => /^[UO]L$/.test(child.tagName)).map((child) => list(child, `${indent}${" ".repeat(mark.length + 1)}`));
      return [...(text ? [`${indent}${mark} ${text}`] : []), ...inner];
    })
    .join("\n");
}

function table(element: HTMLTableElement): string {
  const rows = [...element.rows].map((row) => `| ${[...row.cells].map((cell) => line(cell).replace(/\n+/g, " ").replaceAll("|", "\\|")).join(" | ")} |`);
  const columns = element.rows[0]?.cells.length ?? 0;
  return columns ? [rows[0], `|${" --- |".repeat(columns)}`, ...rows.slice(1)].join("\n") : "";
}

/** The pasted text as Markdown, or null when the plain words say as much (or are Markdown already). */
export function pastedText(html: string, plain: string): string | null {
  if (!html || /^(#{1,6} |[-*] |\d+\. .*\n\n#)/m.test(plain)) return null;
  const { body } = new DOMParser().parseFromString(html, "text/html");
  const out: string[] = [];
  blocks(body, out);
  const text = out.filter(Boolean).join("\n\n");
  return text || null;
}
