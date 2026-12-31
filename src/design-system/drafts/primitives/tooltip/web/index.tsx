'use client';

import {
  cloneElement,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import styles from './tooltip.module.css';

export type TooltipProps = {
  /** The tip's text, such as a country's name or what a field is for. */
  content: ReactNode;
  /** A bold heading above the text. The tip becomes a card, 300 px wide. */
  title?: string;
  /** light: white. dark: dark grey. */
  look?: 'light' | 'dark';
  /** What the tip is about: one button, link or other element that can take focus. */
  children: ReactElement<{ 'aria-describedby'?: string }>;
  /** The side the tip prefers. It flips to the opposite side when there is no room. */
  side?: Side;
};

type Side = 'top' | 'bottom' | 'left' | 'right';
const opposite = { top: 'bottom', bottom: 'top', left: 'right', right: 'left' } as const;
const GAP = 12 / 16; // em: the arrow (6) and 6 of air, as on the website
const MARGIN = 8; // px: the tip keeps this far from the window's edges
const CORNER = 14; // px: the arrow keeps this far from the tip's corners

export function Tooltip({ content, title, children, look = 'light', side = 'top' }: TooltipProps) {
  const id = useId();
  const anchor = useRef<HTMLSpanElement>(null);
  const tip = useRef<HTMLSpanElement>(null);
  const leaving = useRef<number | undefined>(undefined);
  // Set while a finger is pressing, so the focus that a tap causes does not also open the tip.
  const byTouch = useRef(false);
  // A tip opened by a finger ignores the mouse: only a second tap, a tap elsewhere, Esc or scrolling close it.
  const openedByTouch = useRef(false);
  const [open, setOpen] = useState(false);
  const [moved, setMoved] = useState(0);
  const [pos, setPos] = useState<{ left: number; top: number; arrow: number; side: Side } | null>(null);

  const show = useCallback(() => {
    window.clearTimeout(leaving.current);
    setOpen(true);
  }, []);
  // A short delay, so the pointer can move onto the tip without it closing.
  const hideSoon = useCallback(() => {
    if (openedByTouch.current) return;
    leaving.current = window.setTimeout(() => setOpen(false), 120);
  }, []);
  const hide = useCallback(() => {
    openedByTouch.current = false;
    setOpen(false);
  }, []);

  // Fixed to the window (in a portal) so nothing can clip it; kept inside the window; flipped if needed.
  useLayoutEffect(() => {
    if (!open || !anchor.current || !tip.current) return setPos(null);
    const a = anchor.current.getBoundingClientRect();
    const t = tip.current.getBoundingClientRect();
    const gap = GAP * parseFloat(getComputedStyle(tip.current).fontSize);
    const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(value, high));
    // Room on each side of the element, less what the tip needs there.
    const spare = {
      top: a.top - gap - t.height - MARGIN,
      bottom: window.innerHeight - a.bottom - gap - t.height - MARGIN,
      left: a.left - gap - t.width - MARGIN,
      right: window.innerWidth - a.right - gap - t.width - MARGIN,
    };
    let placed: Side = spare[side] < 0 && spare[opposite[side]] > spare[side] ? opposite[side] : side;
    // No room on either side: go above or below instead.
    if ((placed === 'left' || placed === 'right') && spare[placed] < 0) placed = spare.top >= 0 || spare.top >= spare.bottom ? 'top' : 'bottom';
    if (placed === 'top' || placed === 'bottom') {
      const centre = a.left + a.width / 2;
      const left = clamp(centre - t.width / 2, MARGIN, window.innerWidth - t.width - MARGIN);
      const top = placed === 'top' ? a.top - gap - t.height : a.bottom + gap;
      setPos({ left, top, arrow: clamp(centre - left, CORNER, t.width - CORNER), side: placed });
    } else {
      const middle = a.top + a.height / 2;
      const top = clamp(middle - t.height / 2, MARGIN, window.innerHeight - t.height - MARGIN);
      const left = placed === 'left' ? a.left - gap - t.width : a.right + gap;
      setPos({ left, top, arrow: clamp(middle - top, CORNER, t.height - CORNER), side: placed });
    }
  }, [open, side, content, title, moved]);

  // Esc closes it; so do scrolling and resizing, which would leave it in the wrong place; and a tap elsewhere.
  useEffect(() => {
    if (!open) return;
    // Esc closes only the tip, not also the popup it may be in.
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      hide();
    };
    const onPointer = (e: PointerEvent) => {
      const target = e.target as Node;
      if (!anchor.current?.contains(target) && !tip.current?.contains(target)) hide();
    };
    // Only a scroll that moves the element matters. Tabbing to an element off screen scrolls it into view, so with
    // keyboard focus the tip follows instead of closing.
    const onScroll = (e: Event) => {
      if (!anchor.current || (e.target instanceof Node && !e.target.contains(anchor.current))) return;
      if (anchor.current.querySelector(':focus-visible')) setMoved((n) => n + 1);
      else hide();
    };
    // One tip at a time: tell the others, then listen for them.
    document.dispatchEvent(new CustomEvent('travingat-tooltip', { detail: id }));
    const onOther = (e: Event) => {
      if ((e as CustomEvent).detail !== id) hide();
    };
    document.addEventListener('travingat-tooltip', onOther);
    document.addEventListener('keydown', onKey, true);
    document.addEventListener('pointerdown', onPointer, true);
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', hide);
    return () => {
      document.removeEventListener('keydown', onKey, true);
      document.removeEventListener('pointerdown', onPointer, true);
      document.removeEventListener('travingat-tooltip', onOther);
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', hide);
    };
  }, [open, hide, id]);

  const placed = pos?.side ?? side;
  return (
    <span
      ref={anchor}
      className={styles.anchor}
      onMouseEnter={show}
      onMouseLeave={hideSoon}
      onFocus={() => {
        if (!byTouch.current) show();
      }}
      onBlur={() => {
        if (!openedByTouch.current) hide();
      }}
      // A tap on a touch screen opens it; a second tap closes it.
      onPointerDown={(e) => {
        byTouch.current = e.pointerType !== 'mouse';
      }}
      onPointerCancel={() => {
        byTouch.current = false;
      }}
      onPointerUp={(e) => {
        if (e.pointerType !== 'mouse') {
          const opening = !openedByTouch.current;
          openedByTouch.current = opening;
          setOpen(opening);
        }
        byTouch.current = false;
      }}
    >
      {cloneElement(children, {
        'aria-describedby': [children.props['aria-describedby'], open && id].filter(Boolean).join(' ') || undefined,
      })}
      {open &&
        createPortal(
          <span
            ref={tip}
            id={id}
            role="tooltip"
            onMouseEnter={show}
            onMouseLeave={hideSoon}
            className={`${styles.tip} ${styles[look]} ${title ? styles.card : ''}`}
            style={{ left: pos?.left ?? 0, top: pos?.top ?? 0, visibility: pos ? 'visible' : 'hidden' }}
          >
            {title ? (
              <>
                <span className={styles.title}>{title}</span>
                <span className={styles.body}>{content}</span>
              </>
            ) : (
              <span className={styles.words}>{content}</span>
            )}
            <svg
              aria-hidden
              viewBox="0 0 12 6"
              className={`${styles.arrow} ${styles[`on-${placed}`]}`}
              style={pos ? { [placed === 'top' || placed === 'bottom' ? 'left' : 'top']: pos.arrow } : undefined}
            >
              <path d="M0 0H12L6.7 5.3Q6 6 5.3 5.3Z" />
            </svg>
          </span>,
          // A popup covers everything outside it, so a tip in one is drawn inside it.
          anchor.current?.closest('dialog[open]') ?? document.body,
        )}
    </span>
  );
}
