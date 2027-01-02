"use client";

import { Download, MoveHorizontal, PanelLeft, Pencil, Send, X, ZoomIn, ZoomOut } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import { dateOnly, useIsPhone } from "@/components/ui";
import { Contents } from "@/components/ui/doc/Contents";
import { docHeadings } from "@/components/ui/doc/headings";
import { Button, IconButton, Text } from "@/design-system";
import { PAGE_WIDTH, pageAt, Pages } from "./Pages";
import { blanks, type PolicyRow } from "./policies";
import styles from "./reader.module.css";

const ZOOMS = [0.5, 0.67, 0.75, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2, 2.5, 3];
/** The space kept free beside the pages: 24 px on each side, and the scrollbar. */
const BESIDE = 64;
const SIDE = 288;

const noteOf = (row: PolicyRow) => `Version ${row.number}, ${row.version ? dateOnly(row.version) : "draft"}`;

async function download(row: PolicyRow) {
  const { policyPdf } = await import("@/lib/policy-pdf");
  policyPdf(row.name, noteOf(row), row.text).save(`travingat-${row.id}-${row.number}${row.version ? "" : "-draft"}.pdf`);
}

function about(row: PolicyRow, canPublish: boolean) {
  if (row.version) return `${dateOnly(row.version)}, ${row.status.label.toLowerCase()}`;
  const left = blanks(row.text).length;
  const before = left ? `${left} ${left === 1 ? "blank" : "blanks"} to fill in before it can be published.` : canPublish ? "" : "Only a super admin can publish it.";
  return `Draft, not published. ${before}`.trim();
}

interface ReaderProps {
  row: PolicyRow;
  canPublish: boolean;
  onEdit: (row: PolicyRow) => void;
  onPublish: (row: PolicyRow) => void;
  onClose: () => void;
}

/** One version's text over the whole window, on pages as in a PDF reader. A draft can be changed and published from here. */
export function PolicyReader({ row, onClose, ...rest }: Omit<ReaderProps, "row"> & { row: PolicyRow | null }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const phone = useIsPhone();
  const open = !!row;

  useEffect(() => {
    const box = dialog.current;
    if (!box || open === box.open) return;
    if (!open) return box.close();
    box.showModal();
    // With a keyboard, the arrows, Page Down and the space bar then scroll the text at once.
    (phone ? box : box.querySelector<HTMLElement>("[data-scrolls-text]"))?.focus({ preventScroll: true });
  }, [open, phone]);

  return (
    <dialog
      ref={dialog}
      tabIndex={-1}
      aria-label={row ? `${row.name} ${row.number}` : undefined}
      className={styles.reader}
      onCancel={(e) => {
        if (e.target !== e.currentTarget) return;
        e.preventDefault();
        onClose();
      }}
    >
      {row && <Reader key={`${row.id} ${row.version}`} row={row} onClose={onClose} {...rest} />}
    </dialog>
  );
}

function Reader({ row, canPublish, onEdit, onPublish, onClose }: ReaderProps) {
  const phone = useIsPhone();
  const [side, setSide] = useState(() => window.innerWidth >= 1100);
  // As large as fits, up to 125%.
  const [zoom, setZoom] = useState(() => {
    const room = (window.innerWidth - (window.innerWidth >= 1100 ? SIDE : 0) - BESIDE) / PAGE_WIDTH;
    return ZOOMS.findLast((step) => step <= Math.min(room, 1.25)) ?? ZOOMS[0];
  });
  const [pages, setPages] = useState(0);
  const [page, setPage] = useState(1);
  const scroller = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const headings = useMemo(() => docHeadings(row.text), [row.text]);

  const see = useCallback(() => {
    if (scroller.current && sheet.current) setPage(pageAt(scroller.current, sheet.current));
  }, []);
  // What was in the middle of the window stays there.
  const drawn = useRef(zoom);
  useLayoutEffect(() => {
    const view = scroller.current;
    if (!view || drawn.current === zoom) return;
    const half = view.clientHeight / 2;
    view.scrollTop = (view.scrollTop + half) * (zoom / drawn.current) - half;
    drawn.current = zoom;
  }, [zoom]);
  const fit = () => setZoom(Math.min(3, Math.max(0.5, (scroller.current!.clientWidth - 48) / PAGE_WIDTH)));

  // Links to a heading scroll to it, without changing the address of the page behind.
  const jump = (e: MouseEvent) => {
    const id = (e.target as Element).closest('a[href^="#"]')?.getAttribute("href")?.slice(1);
    if (!id) return;
    e.preventDefault();
    document.getElementById(id)?.scrollIntoView();
  };

  const draft = !row.version;
  const changed = row.kind !== "First version" && (
    <section className={styles.changed} aria-label="What changed">
      <Text variant="text-sm" weight="semibold">
        What changed
      </Text>
      <ul>
        {row.summary.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    </section>
  );
  const button = { size: "sm", variant: "ghost" } as const;

  return (
    <>
      <header className={styles.bar}>
        {!phone && <IconButton label={side ? "Hide the contents" : "Show the contents"} {...button} expanded={side} icon={<PanelLeft size={20} />} onPress={() => setSide(!side)} />}
        <div className={styles.title}>
          <Text as="h2" variant="text-md" weight="semibold" lines={1}>
            {`${row.name} ${row.number}`}
          </Text>
          <Text variant="text-xs" color="color-white-400">
            {about(row, canPublish)}
          </Text>
        </div>
        {!phone && (
          <div className={styles.view} role="toolbar" aria-label="View">
            {pages > 0 && (
              <span className={styles.count}>
                Page {Math.min(page, pages)} of {pages}
              </span>
            )}
            <IconButton label="Zoom out" {...button} disabled={zoom <= ZOOMS[0]} icon={<ZoomOut size={20} />} onPress={() => setZoom(ZOOMS.findLast((step) => step < zoom - 0.005) ?? ZOOMS[0])} />
            <span className={styles.zoom}>{Math.round(zoom * 100)}%</span>
            <IconButton label="Zoom in" {...button} disabled={zoom >= 3} icon={<ZoomIn size={20} />} onPress={() => setZoom(ZOOMS.find((step) => step > zoom + 0.005) ?? 3)} />
            <IconButton label="Fit to width" {...button} icon={<MoveHorizontal size={20} />} onPress={fit} />
          </div>
        )}
        <div className={styles.actions}>
          <IconButton label="Download PDF" {...button} icon={<Download size={20} />} onPress={() => download(row)} />
          {draft && <Button label="Edit" variant="secondary" size="sm" iconStart={<Pencil size={16} />} onPress={() => onEdit(row)} />}
          {draft && canPublish && <Button label="Publish" size="sm" iconStart={<Send size={16} />} disabled={blanks(row.text).length > 0} onPress={() => onPublish(row)} />}
        </div>
        <IconButton label="Close" {...button} icon={<X size={20} />} onPress={onClose} />
      </header>
      <div className={styles.body} onClick={jump}>
        {!phone && side && (
          <aside className={styles.side} style={{ width: SIDE }} data-scrolls>
            {changed}
            <Contents headings={headings} titled={false} />
          </aside>
        )}
        <div ref={scroller} className={styles.scroller} role="region" aria-label="Text" tabIndex={0} data-scrolls-text onScroll={see}>
          {phone && changed}
          <Pages title={row.name} note={noteOf(row)} text={row.text} sheet={sheet} zoom={phone ? null : zoom} onCount={setPages} />
        </div>
      </div>
    </>
  );
}
