"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { Icon, IconButton, Text } from "@/design-system";
import styles from "./dialogs.module.css";

/** Details of one row, beside its list. A dialog or menu opened from inside it shows above it. */
export function SidePanel({
  open,
  onClose,
  title,
  description,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  /** Stays at the bottom, such as Approve and Reject. */
  footer?: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const panel = ref.current;
    if (!panel) return;
    if (open && !panel.open) {
      panel.showModal();
      panel.focus({ preventScroll: true });
    } else if (!open && panel.open) panel.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      tabIndex={-1}
      aria-label={title}
      className={styles.panel}
      onCancel={(e) => {
        // A dialog inside this one also sends "cancel", and React passes it up.
        if (e.target !== e.currentTarget) return;
        e.preventDefault();
        onClose();
      }}
      // A press on the dimmed page lands on the dialog itself, outside its box.
      onMouseDown={(e) => {
        if (e.target !== e.currentTarget) return;
        const box = e.currentTarget.getBoundingClientRect();
        if (e.clientX < box.left) onClose();
      }}
    >
      {open && (
        <>
          <div className={styles.panelHeader}>
            <div className={styles.panelTitle}>
              <Text as="h2" variant="h7">
                {title}
              </Text>
              {description && (
                <Text variant="text-sm" color="color-white-400">
                  {description}
                </Text>
              )}
            </div>
            <IconButton label="Close" size="sm" variant="ghost" icon={<Icon name="close" size={20} />} onPress={onClose} />
          </div>
          <div className={styles.panelBody}>{children}</div>
          {footer && <div className={styles.panelFooter}>{footer}</div>}
        </>
      )}
    </dialog>
  );
}
