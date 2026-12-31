"use client";

import { Plus } from "lucide-react";
import { useId, useState, type FormEvent, type ReactNode } from "react";
import { Button, Dialog, Spinner, Text } from "@/design-system";
import { TextArea } from "./fields";
import { useIsPhone } from "./useIsPhone";
import styles from "./dialogs.module.css";

export interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  /** Names what it is about: "Delete Asha's profile?" */
  title: string;
  /** What will happen, whether it can be undone, and whether an email is sent. */
  children: ReactNode;
  /** Fields that matter less than the reason; they come after it. */
  more?: ReactNode;
  /** The action itself, such as "Delete profile". Never "OK" or "Yes". */
  confirmLabel: string;
  /** Said while it runs, such as "Deleting…". */
  busyLabel: string;
  /** For something that removes or blocks. */
  destructive?: boolean;
  /** Asks for a reason, passed to onConfirm. */
  reason?: {
    label: string;
    hint?: string;
    placeholder?: string;
    required?: boolean;
    /** Said when it is required and still empty. */
    missing?: string;
    /** Already written, to change. */
    initial?: string;
    /** Buttons that add a ready-made sentence. */
    suggestions?: { label: string; text: string }[];
  };
  /**
   * Does the work. The dialog closes when it finishes. If it fails, the dialog stays open with the error's message:
   * a toast would be hidden behind it.
   */
  onConfirm: (reason: string) => Promise<unknown>;
}

export function ConfirmDialog(props: ConfirmDialogProps) {
  // Each opening starts fresh, without the last reason or error.
  const [opened, setOpened] = useState(0);
  const [wasOpen, setWasOpen] = useState(props.open);
  if (props.open !== wasOpen) {
    setWasOpen(props.open);
    if (props.open) setOpened((n) => n + 1);
  }
  return <Confirm key={opened} {...props} />;
}

function Confirm({
  open,
  onClose,
  title,
  children,
  more,
  confirmLabel,
  busyLabel,
  destructive = false,
  reason,
  onConfirm,
}: ConfirmDialogProps) {
  const formId = useId();
  const phone = useIsPhone();
  const [text, setText] = useState(reason?.initial ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [asked, setAsked] = useState(false);
  const missing = !!reason?.required && !text.trim();

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    // Also reached from outside a form on the page: a React portal's submit travels up through its parents.
    e.stopPropagation();
    if (busy) return;
    if (missing) {
      setAsked(true);
      return;
    }
    setBusy(true);
    setError("");
    try {
      await onConfirm(text.trim());
      onClose();
    } catch (cause) {
      setError(cause instanceof Error && cause.message ? cause.message : "That didn't work. Try again.");
    } finally {
      setBusy(false);
    }
  };

  // Side by side, or one above the other on a phone, where a longer label would be cut off.
  const size = phone ? { fullWidth: true } : { grow: true };
  const cancel = (
    <Button key="cancel" label="Cancel" variant="secondary" size="md" {...size} disabled={busy} onPress={onClose} />
  );
  const confirm = (
    <Button
      key="confirm"
      type="submit"
      label={busy ? busyLabel : confirmLabel}
      variant={destructive ? "coral" : "primary"}
      size="md"
      {...size}
      disabled={busy}
      iconStart={busy ? <Spinner size={16} /> : undefined}
    />
  );

  return (
    <Dialog
      open={open}
      onClose={() => !busy && onClose()}
      title={title}
      layout={phone ? "phone" : "desktop"}
      width={440}
      closeButton={false}
    >
      <form id={formId} onSubmit={submit} className={styles.content}>
        <Text as="div" variant="text-sm" color="color-white-300">
          {children}
        </Text>
        {reason && (
          <TextArea
            label={reason.label}
            optional={!reason.required}
            hint={reason.hint}
            error={asked && missing ? (reason.missing ?? "Write a reason first.") : undefined}
            placeholder={reason.placeholder}
            rows={3}
            value={text}
            disabled={busy}
            onChange={(e) => setText(e.target.value)}
          />
        )}
        {reason?.suggestions && (
          <div role="group" aria-label="Add a sentence" className={styles.suggestions}>
            {reason.suggestions.map((suggestion) => (
              <Button
                key={suggestion.label}
                label={suggestion.label}
                size="xs"
                variant="secondary"
                iconStart={<Plus size={14} />}
                disabled={busy}
                onPress={() => setText((old) => [old.trim(), suggestion.text].filter(Boolean).join("\n"))}
              />
            ))}
          </div>
        )}
        {more}
        {error && (
          <div role="alert">
            <Text variant="text-sm" color="color-danger-300">
              {error}
            </Text>
          </div>
        )}
        <div className={styles.actions}>
          {phone ? [confirm, cancel] : [cancel, confirm]}
        </div>
      </form>
    </Dialog>
  );
}
