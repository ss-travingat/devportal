import { jsPDF } from "jspdf";

const MARGIN = 20;

// The PDF's own font has only these characters. The others that our texts may use get a word or a plain sign.
const SIGNS: Record<string, string> = { "₹": "Rs. ", "→": "->", "←": "<-", "≥": ">=", "≤": "<=", "\u2011": "-", "\u00a0": " ", "\u202f": " " };
const printable = (text: string) => text.replace(/[^\n\x20-\x7e\xa1-\xff\u2013\u2014\u2018\u2019\u201c\u201d\u2022\u2026]/g, (sign) => SIGNS[sign] ?? "");

/** Links become their words, with the address when it says something else. */
const plain = (text: string) =>
  text
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, words: string, address: string) => (/^https?:/.test(address) && !address.includes(words) ? `${words} (${address})` : words))
    .replace(/\\([\\`*_{}[\]()#+\-.!|])/g, "$1");

/** A text as an A4 PDF. It knows what the policies use: headings, lists, tables as lines, links and **bold**. */
export function policyPdf(title: string, note: string, text: string): jsPDF {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const right = doc.internal.pageSize.getWidth() - MARGIN;
  const bottom = doc.internal.pageSize.getHeight() - MARGIN;
  const scale = doc.internal.scaleFactor;
  let y = MARGIN + 4;

  const write = (value: string, size: number, { bold = false, grey = false, left = MARGIN, keep = 1, mark = "" } = {}) => {
    const line = size * 0.5;
    const room = (lines: number) => {
      if (y + line * (lines - 1) <= bottom) return;
      doc.addPage();
      y = MARGIN + 4;
    };
    // getTextWidth counts pairs of letters closer together than they are drawn, which eats the spaces.
    const width = (words: string) => (doc.getStringUnitWidth(words, { doKerning: false }) * size) / scale;
    doc.setFontSize(size).setTextColor(grey ? 95 : 20);
    room(keep);
    if (mark) doc.setFont("helvetica", "normal").text(mark, left - width(`${mark} `) - 0.5, y);
    let x = left;
    value.split("**").forEach((part, i) => {
      doc.setFont("helvetica", bold || i % 2 === 1 ? "bold" : "normal");
      for (const word of part.split(/(?<= )/)) {
        if (x > left && x + width(word.trimEnd()) > right) {
          x = left;
          y += line;
          room(1);
        }
        doc.text(word, x, y);
        x += width(word);
      }
    });
    y += line;
  };

  doc.setProperties({ title });
  write(title, 20, { bold: true });
  write(note, 10, { grey: true });
  y += 4;
  for (const line of printable(text).split("\n").map(plain)) {
    const heading = /^(#{1,6}) +(.*)/.exec(line);
    const item = /^( *)([-*+]|\d+[.)]) +(.*)/.exec(line);
    if (!line.trim()) y += 2;
    else if (heading) {
      y += 4;
      // A heading never stays alone at the bottom of a page.
      write(heading[2].replaceAll("**", ""), heading[1].length > 2 ? 11.5 : 13, { bold: true, keep: 4 });
    } else if (item) {
      const number = /\d/.test(item[2]);
      write(item[3], 10.5, { left: MARGIN + (number ? 7 : 5) + Math.min(item[1].length, 6) * 1.5, mark: number ? item[2] : "\u2022" });
      y += 0.8;
    } else if (/^\|[\s|:-]+\|$/.test(line)) continue;
    else if (line.startsWith("|")) write(line.replace(/^\| *| *\|$/g, "").replace(/ *\| */g, "  |  "), 10.5);
    else write(line, 10.5);
  }
  return doc;
}
