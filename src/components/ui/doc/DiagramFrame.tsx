"use client";

import { Copy, Maximize2, RotateCcw, X, ZoomIn, ZoomOut } from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { IconButton, Spinner, Text } from "@/design-system";
import styles from "./DiagramFrame.module.css";

export interface DiagramFrameProps {
  /** What the diagram shows, for screen readers. */
  label: string;
  /** The drawing: an <svg>. */
  children: ReactNode;
  /** Copies the drawing. Gives back what to say afterwards, such as "Copied". */
  onCopy?: (drawing: SVGSVGElement) => Promise<string>;
}

/** A diagram that can be moved, zoomed and opened over the whole screen. */
export function DiagramFrame(props: DiagramFrameProps) {
  const [full, setFull] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const frame = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const box = dialog.current;
    if (!box || full === box.open) return;
    if (full) box.showModal();
    else {
      box.close();
      // The button that opened it was drawn again, so the browser can't give focus back to it.
      frame.current?.querySelector<HTMLElement>("[data-full] button")?.focus();
    }
  }, [full]);

  // The drawing is in one place at a time: two copies would share the ids inside the svg.
  return (
    <div ref={frame} className={styles.frame}>
      {!full && <Canvas {...props} onFull={() => setFull(true)} />}
      <dialog
        ref={dialog}
        aria-label={props.label}
        className={styles.full}
        onCancel={(e) => {
          e.preventDefault();
          setFull(false);
        }}
      >
        {full && <Canvas {...props} onClose={() => setFull(false)} />}
      </dialog>
    </div>
  );
}

const START = { zoom: 1, x: 0, y: 0 };
const clamp = (zoom: number) => Math.min(4, Math.max(0.25, zoom));
const STEP = 0.25;
const ARROW = 40;

function Canvas({ label, children, onCopy, onFull, onClose }: DiagramFrameProps & { onFull?: () => void; onClose?: () => void }) {
  const [view, setView] = useState(START);
  const [held, setHeld] = useState(false);
  const [copying, setCopying] = useState(false);
  const [said, setSaid] = useState("");
  const canvas = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());

  const zoom = (by: number) => setView((v) => ({ ...v, zoom: clamp(v.zoom + by) }));
  const move = (x: number, y: number) => setView((v) => ({ ...v, x: v.x + x, y: v.y + y }));

  useEffect(() => {
    if (!said) return;
    const timer = setTimeout(() => setSaid(""), 3000);
    return () => clearTimeout(timer);
  }, [said]);

  const copy = async () => {
    const drawing = canvas.current?.querySelector("svg");
    if (!onCopy || !drawing || copying) return;
    setCopying(true);
    try {
      setSaid(await onCopy(drawing));
    } catch {
      setSaid("Couldn't copy it");
    } finally {
      setCopying(false);
    }
  };

  const keys = (e: KeyboardEvent) => {
    // Ctrl or Cmd with these keys zooms the browser.
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const action = {
      "+": () => zoom(STEP),
      "=": () => zoom(STEP),
      "-": () => zoom(-STEP),
      "0": () => setView(START),
      ArrowLeft: () => move(ARROW, 0),
      ArrowRight: () => move(-ARROW, 0),
      ArrowUp: () => move(0, ARROW),
      ArrowDown: () => move(0, -ARROW),
    }[e.key];
    if (!action) return;
    e.preventDefault();
    action();
  };

  // One pointer moves the drawing; two zoom it.
  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    setHeld(true);
  };
  const drag = (e: PointerEvent) => {
    const before = pointers.current.get(e.pointerId);
    if (!before) return;
    const now = { x: e.clientX, y: e.clientY };
    const other = [...pointers.current].find(([id]) => id !== e.pointerId)?.[1];
    pointers.current.set(e.pointerId, now);
    if (!other) return move(now.x - before.x, now.y - before.y);
    const apart = (point: typeof now) => Math.hypot(point.x - other.x, point.y - other.y) || 1;
    setView((v) => ({ ...v, zoom: clamp((v.zoom * apart(now)) / apart(before)) }));
  };
  const up = (e: PointerEvent) => {
    pointers.current.delete(e.pointerId);
    setHeld(pointers.current.size > 0);
  };

  const icon = 16;
  return (
    <div className={styles.box}>
      <div
        ref={canvas}
        role="group"
        aria-label={`${label}. Arrow keys move it, plus and minus zoom, 0 resets.`}
        tabIndex={0}
        className={`${styles.canvas} ${onClose ? styles.locked : ""}`}
        data-held={held}
        onKeyDown={keys}
        onPointerDown={down}
        onPointerMove={drag}
        onPointerUp={up}
        onPointerCancel={up}
        onDoubleClick={() => setView(START)}
      >
        <div className={styles.drawing} style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.zoom})` }}>
          {children}
        </div>
      </div>
      <div className={styles.tools} role="toolbar" aria-label="Diagram">
        <IconButton label="Zoom in" size="xs" variant="ghost" icon={<ZoomIn size={icon} />} onPress={() => zoom(STEP)} />
        <IconButton label="Zoom out" size="xs" variant="ghost" icon={<ZoomOut size={icon} />} onPress={() => zoom(-STEP)} />
        <IconButton label="Reset the view" size="xs" variant="ghost" icon={<RotateCcw size={icon} />} onPress={() => setView(START)} />
        {onCopy && (
          <IconButton
            label="Copy as an image"
            size="xs"
            variant="ghost"
            disabled={copying}
            icon={copying ? <Spinner size={icon} /> : <Copy size={icon} />}
            onPress={copy}
          />
        )}
        {onFull && (
          <span data-full className={styles.tool}>
            <IconButton label="Full screen" size="xs" variant="ghost" icon={<Maximize2 size={icon} />} onPress={onFull} />
          </span>
        )}
        {onClose && <IconButton label="Close full screen" size="xs" variant="ghost" icon={<X size={icon} />} onPress={onClose} />}
      </div>
      <div role="status" className={said ? styles.said : undefined}>
        {said && (
          <Text as="span" variant="text-xs">
            {said}
          </Text>
        )}
      </div>
    </div>
  );
}
