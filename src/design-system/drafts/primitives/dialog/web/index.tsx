'use client';

import { useEffect, useId, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import styles from './dialog.module.css';

export type DialogProps = {
  /** Whether it is showing. The app sets it. */
  open: boolean;
  /** Called when it should close: ×, Esc, a press outside, or dragging the phone sheet down. */
  onClose: () => void;
  /** Its heading, such as "34 Countries". */
  title: string;
  /** Keeps the heading for screen readers only, for a popup that shows its own. */
  titleHidden?: boolean;
  /** A grey line under the heading. */
  description?: string;
  /** What it holds. It scrolls when it is too tall. */
  children: ReactNode;
  /** Stays at the bottom while the rest scrolls, such as a row of buttons. */
  footer?: ReactNode;
  /** phone: a sheet that slides up from the bottom. desktop: a box in the centre. fullscreen: the whole phone screen. */
  layout?: 'phone' | 'desktop' | 'fullscreen';
  /** desktop only: how wide it is as Figma gives it, in px. Never wider than the screen. */
  width?: number;
  /** Show ×. Turn it off when the popup has its own Cancel button. */
  closeButton?: boolean;
  /** Mobile only. The phone's notch and home bar, from the app: `safeArea={useSafeAreaInsets()}`. */
  safeArea?: { top: number; bottom: number };
};

const DRAG_TO_CLOSE = 100; // px dragged down before letting go closes the sheet

export function Dialog({
  open,
  onClose,
  title,
  titleHidden = false,
  description,
  children,
  footer,
  layout = 'phone',
  width = 400,
  closeButton = true,
}: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  const [closing, setClosing] = useState(false);
  const [drag, setDrag] = useState(0);
  const [released, setReleased] = useState(0);
  const dragStart = useRef<number | null>(null);
  const pressedOutside = useRef(false);
  const phone = layout === 'phone';

  // The browser's own modal dialog: focus moves into it, the page behind cannot be used, and it sits above
  // everything. When `open` turns false, the closing animation plays first.
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open) {
      // Also when it is opened again while still closing.
      setClosing(false);
      setDrag(0);
      if (dialog.open) return;
      // The page stops scrolling while a popup is open, so its scrollbar goes away; the CSS keeps that space free, or
      // the page would jump sideways. Not measured again for a popup over a popup, as the scrollbar is gone by then.
      if (!document.querySelector('dialog:modal')) {
        const root = document.documentElement;
        root.style.setProperty('--dialog-scrollbar', `${window.innerWidth - root.clientWidth}px`);
      }
      dialog.showModal();
      // Focus goes to the dialog itself, not its first button, so no focus ring appears when it opens. Tab then
      // moves into it as usual.
      dialog.focus({ preventScroll: true });
    } else if (dialog.open) {
      const lessMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      setClosing(true);
      const timer = setTimeout(
        () => {
          dialog.close();
          setClosing(false);
          setDrag(0);
        },
        lessMotion ? 0 : 300,
      );
      return () => clearTimeout(timer);
    }
  }, [open]);

  // The app may refuse to close (it asks first, or is still saving): the sheet then goes back up.
  useEffect(() => {
    if (open) setDrag(0);
  }, [released]);

  const onDragStart = (e: PointerEvent) => {
    // A press on × is not a drag.
    if (!phone || e.pointerType === 'mouse' || (e.target as Element).closest('button')) return;
    dragStart.current = e.clientY;
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onDragMove = (e: PointerEvent) => {
    if (dragStart.current !== null) setDrag(Math.max(0, e.clientY - dragStart.current));
  };
  const onDragEnd = () => {
    if (dragStart.current === null) return;
    dragStart.current = null;
    if (drag > DRAG_TO_CLOSE) {
      onClose();
      setReleased((n) => n + 1);
    } else setDrag(0);
  };

  return (
    <dialog
      ref={ref}
      tabIndex={-1}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      className={`${styles.dialog} ${styles[layout]} ${closing ? styles.closing : ''}`}
      style={layout === 'desktop' ? { maxWidth: `${width / 16}em` } : undefined}
      // Esc: let the app close it, so the closing animation plays. Handled on the key too, so it also works for
      // key presses made by scripts, which the browser's own "cancel" ignores.
      onKeyDown={(e) => {
        if (e.key !== 'Escape') return;
        e.preventDefault();
        // Only this popup, not one it is inside.
        e.stopPropagation();
        onClose();
      }}
      onCancel={(e) => {
        // A file picker or an inner popup also sends "cancel", and it travels up to here.
        if (e.target !== e.currentTarget) return;
        e.preventDefault();
        onClose();
      }}
      // Closed by the browser itself, such as by a <form method="dialog">: tell the app.
      onClose={(e) => {
        if (e.target === e.currentTarget && !e.currentTarget.open && open) onClose();
      }}
      // A press on the dialog element itself is a press outside the panel, on the dimmed page. It must also start
      // there, so selecting text and letting go outside does not close it.
      onPointerDown={(e) => {
        pressedOutside.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        if (pressedOutside.current && e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={styles.panel}
        style={drag ? { transform: `translateY(${drag}px)`, transition: dragStart.current === null ? undefined : 'none' } : undefined}
      >
        <div className={styles.header} onPointerDown={onDragStart} onPointerMove={onDragMove} onPointerUp={onDragEnd} onPointerCancel={onDragEnd}>
          {phone && <div className={styles.handle} aria-hidden />}
          <div className={styles.titleRow}>
            <h2 id={titleId} className={titleHidden ? styles.hidden : styles.title}>
              {title}
            </h2>
            {closeButton && (
              <button type="button" className={styles.close} onClick={onClose} aria-label="Close">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
                  <path d="M18 6L6 18M6 6l12 12" />
                </svg>
              </button>
            )}
          </div>
          {description && (
            <p id={descriptionId} className={styles.description}>
              {description}
            </p>
          )}
        </div>
        {/* Focusable, so the keyboard can scroll it even when it holds only text. */}
        <div className={styles.body} tabIndex={0}>
          {children}
        </div>
        {footer && <div className={styles.footer}>{footer}</div>}
      </div>
    </dialog>
  );
}
