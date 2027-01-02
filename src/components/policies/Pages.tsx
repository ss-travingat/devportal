"use client";

import { memo, useLayoutEffect, useMemo, useRef, useState, type RefObject } from "react";
import { Text } from "@/design-system";
import { DocText } from "@/components/ui/doc/DocText";
import styles from "./reader.module.css";

/** An A4 page in px, the empty edge inside it, and the space between two pages. */
export const PAGE_WIDTH = 794;
const PAGE_HEIGHT = 1123;
const EDGE = 76;
const GAP = 16;
const STEP = PAGE_HEIGHT + GAP;

interface Block {
  /** What moves to the next page. */
  element: HTMLElement;
  /** Where it ends, if that isn't the end of the element. */
  end?: () => number;
  /** A heading, or the top row of a table: never the last thing on a page. */
  leads?: boolean;
}

const isList = (element: Element) => element.matches("ul, ol");

/** The parts of a text that stay in one piece: paragraphs, list items and table rows. */
function blocksOf(element: HTMLElement): Block[] {
  const children = [...element.children] as HTMLElement[];
  if (isList(element)) return children.flatMap(blocksOf);
  const inner = children.findIndex(isList);
  if (element.matches("li") && inner >= 0) return [{ element, end: () => children[inner].getBoundingClientRect().top }, ...children.slice(inner).flatMap(blocksOf)];
  const rows = [...element.querySelectorAll<HTMLElement>("tr")];
  if (rows.length) return [{ element, end: () => rows[0].getBoundingClientRect().bottom, leads: rows.length > 1 }, ...rows.slice(1).map((row) => ({ element: row }))];
  return [{ element, leads: /^H[1-6]$/.test(element.tagName) }];
}

const clear = (sheet: HTMLElement) =>
  sheet.querySelectorAll<HTMLElement>("[data-moved]").forEach((element) => {
    element.style.removeProperty("margin-top");
    element.style.removeProperty("padding-top");
    delete element.dataset.moved;
  });

/** Moves what would be cut by the end of a page to the next one. Gives back how many pages there are, or 0 when a part is longer than a page. */
function paginate(sheet: HTMLElement, text: HTMLElement): number {
  clear(sheet);
  const box = sheet.getBoundingClientRect();
  const scale = box.width / PAGE_WIDTH;
  const at = (y: number) => (y - box.top) / scale;
  // The title and the line under it, then what is inside the document.
  const blocks = [...text.querySelectorAll<HTMLElement>(":scope > :not(:last-child), :scope > :last-child > *")].flatMap(blocksOf);

  const move = (element: HTMLElement, to: number) => {
    const row = element.matches("tr");
    const moved = row ? ([...element.children] as HTMLElement[]) : [element];
    const side = row ? "paddingTop" : "marginTop";
    // Twice: a margin first has to grow past the one of the part above it.
    for (let i = 0; i < 2; i++) {
      const missing = to - at(element.getBoundingClientRect().top);
      if (missing < 0.5) return;
      for (const one of moved) {
        one.style[side] = `${parseFloat(getComputedStyle(one)[side]) + missing}px`;
        one.dataset.moved = "";
      }
      if (row) return;
    }
  };

  const endOf = ({ element, end }: Block) => at(end?.() ?? element.getBoundingClientRect().bottom);

  for (const [i, block] of blocks.entries()) {
    const from = at(block.element.getBoundingClientRect().top);
    const to = endOf(block);
    const page = Math.floor(from / STEP);
    if (to - from > PAGE_HEIGHT - 2 * EDGE) {
      clear(sheet);
      return 0;
    }
    // A heading only stays when what follows it fits too.
    let last = i;
    while (blocks[last].leads && last < blocks.length - 1) last++;
    if (endOf(blocks[last]) > page * STEP + PAGE_HEIGHT - EDGE && from > page * STEP + EDGE + 1) move(block.element, (page + 1) * STEP + EDGE);
  }
  return Math.floor(at(text.getBoundingClientRect().bottom - 1) / STEP) + 1;
}

/** Which page is in the middle of the window. */
export const pageAt = (scroller: HTMLElement, sheet: HTMLElement) => {
  const [view, box] = [scroller.getBoundingClientRect(), sheet.getBoundingClientRect()];
  return Math.max(1, Math.floor((view.top + view.height / 2 - box.top) / ((STEP * box.width) / PAGE_WIDTH)) + 1);
};

interface PagesProps {
  title: string;
  note: string;
  /** In Markdown. */
  text: string;
  sheet: RefObject<HTMLDivElement | null>;
  /** 1 is the size it prints at. Null, for phones: one sheet as wide as the screen. */
  zoom: number | null;
  /** How many pages there are, or 0 for one long sheet. */
  onCount: (pages: number) => void;
}

/** A text on white A4 pages, one under the other, as a PDF reader shows it. */
export const Pages = memo(function Pages({ title, note, text, sheet, zoom, onCount }: PagesProps) {
  const words = useRef<HTMLDivElement>(null);
  const [{ pages, height }, setSize] = useState({ pages: 0, height: 0 });
  const paged = zoom !== null;
  // Drawn once: drawing it again makes new tables, without the rows that were moved.
  const body = useMemo(() => <DocText>{text}</DocText>, [text]);

  useLayoutEffect(() => {
    const [paper, inside] = [sheet.current, words.current];
    if (!paper || !inside) return;
    const count = () => {
      if (!paged) clear(paper);
      // Nothing can be measured until the window around it shows.
      else if (!paper.offsetWidth) return;
      const found = paged ? paginate(paper, inside) : 0;
      setSize({ pages: found, height: found ? found * STEP - GAP : inside.offsetHeight + 2 * EDGE });
      onCount(found);
    };
    count();
    // Again when it shows, and when the font arrives and the lines break elsewhere.
    let frame = 0;
    const watcher = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(count);
    });
    watcher.observe(inside);
    return () => {
      watcher.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [title, note, text, sheet, paged, onCount]);

  const paper = (
    <div ref={sheet} className={styles.paper} style={paged ? { width: PAGE_WIDTH, minHeight: height, padding: EDGE, transform: `scale(${zoom})` } : undefined}>
      <div ref={words}>
        <Text as="div" variant="h4">
          {title}
        </Text>
        <div className={styles.note}>
          <Text variant="text-sm">{note}</Text>
        </div>
        {body}
      </div>
      {Array.from({ length: Math.max(0, pages - 1) }, (_, i) => (
        // Over the edges of both pages too, so the sides of a table stop where its page does.
        <div key={i} aria-hidden className={styles.between} style={{ top: (i + 1) * STEP - GAP - EDGE, paddingBlock: EDGE }}>
          <div style={{ height: GAP }} />
        </div>
      ))}
    </div>
  );
  // Drawn larger, not laid out again: the lines and pages are the same at every size. The box around it takes the space.
  return (
    <div className={styles.space} style={paged ? { width: PAGE_WIDTH * zoom, height: height * zoom } : undefined}>
      {paper}
    </div>
  );
});
