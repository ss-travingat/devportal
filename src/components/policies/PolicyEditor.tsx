"use client";

import { useEffect, useRef, useState, type ClipboardEvent, type FormEvent } from "react";
import { Checkbox, ConfirmDialog, TextArea, useIsPhone } from "@/components/ui";
import { Button, Dialog, Spinner, Text } from "@/design-system";
import { pastedText } from "./pastedText";
import { DOCUMENTS, type DraftChanges, type PolicyId, type PolicyVersion } from "./policies";
import styles from "./policies.module.css";
import { PolicyError } from "./usePolicies";

/** Writes the next version of a document: the draft, or the newest text to start from. */
export function PolicyEditor({ id, newest, onSave, onClose }: { id: PolicyId; newest?: PolicyVersion; onSave: (changes: DraftChanges) => Promise<unknown>; onClose: () => void }) {
  const phone = useIsPhone();
  const { name } = DOCUMENTS.find((document) => document.id === id)!;
  const draft = newest && !newest.version ? newest : undefined;
  const [before] = useState({ text: newest?.text ?? "", summary: draft?.summary.join("\n") ?? "", important: draft?.important ?? false });
  const [form, setForm] = useState(before);
  const [failed, setFailed] = useState<{ message: string; field: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const area = useRef<HTMLTextAreaElement>(null);
  const element = useRef<HTMLFormElement>(null);

  // All of it is selected, so pasting puts the new text in the old one's place. After the popup has taken the focus.
  useEffect(() => {
    const timer = setTimeout(() => {
      area.current?.focus({ preventScroll: true });
      area.current?.select();
    });
    return () => clearTimeout(timer);
  }, []);

  const set = (changes: Partial<typeof form>) => {
    setForm((old) => ({ ...old, ...changes }));
    setFailed(null);
  };
  const paste = (e: ClipboardEvent<HTMLTextAreaElement>) => {
    const text = pastedText(e.clipboardData.getData("text/html"), e.clipboardData.getData("text/plain"));
    if (!text) return;
    e.preventDefault();
    const { value, selectionStart, selectionEnd } = e.currentTarget;
    // The browser's own way, so it can be undone.
    if (!document.execCommand("insertText", false, text)) set({ text: value.slice(0, selectionStart) + text + value.slice(selectionEnd) });
  };
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setFailed(null);
    try {
      await onSave({ ...form, summary: form.summary.split("\n").map((line) => line.trim()).filter(Boolean) });
    } catch (error) {
      setFailed({ message: error instanceof Error ? error.message : "It couldn't be saved. Try again.", field: error instanceof PolicyError ? error.field : "" });
      setSaving(false);
    }
  };
  const close = () => {
    if (saving) return;
    if (JSON.stringify(form) === JSON.stringify(before)) onClose();
    else setLeaving(true);
  };
  const errorOf = (field: string) => (failed?.field === field ? failed.message : undefined);
  const size = { size: "md", grow: phone } as const;

  return (
    <>
      <Dialog
        open
        onClose={close}
        title={`Update ${name}`}
        description="Saved as a draft. Nothing changes for anyone until it is published."
        layout={phone ? "phone" : "desktop"}
        width={760}
        footer={
          <div className={styles.footer}>
            {failed && (
              <div role="alert">
                <Text variant="text-sm" color="color-danger-300">
                  {failed.field ? "One field needs a change." : failed.message}
                </Text>
              </div>
            )}
            <div className={styles.buttons}>
              <Button label="Cancel" variant="secondary" {...size} disabled={saving} onPress={close} />
              <Button label={saving ? "Saving…" : "Save draft"} {...size} disabled={saving} iconStart={saving ? <Spinner size={16} /> : undefined} onPress={() => element.current?.requestSubmit()} />
            </div>
          </div>
        }
      >
        <form ref={element} onSubmit={submit} noValidate className={styles.form}>
          <TextArea
            ref={area}
            label="Text"
            hint="Paste the new text over this one. Headings, lists, bold and links from Google Docs or Word are kept. A heading starts with ##, a list line with a dash."
            rows={phone ? 10 : 12}
            value={form.text}
            error={errorOf("text")}
            disabled={saving}
            onPaste={paste}
            onChange={(e) => set({ text: e.target.value })}
          />
          <TextArea
            label="What changed"
            hint="One plain sentence per line. Everyone can read this on app.travingat.com/legal."
            rows={4}
            value={form.summary}
            error={errorOf("summary")}
            disabled={saving}
            onChange={(e) => set({ summary: e.target.value })}
          />
          <Checkbox
            label="Important change"
            hint={id === "terms" ? "For new rules. Members have to agree again. Leave it off for clearer words." : "For a new use of data. Members are shown what changed. Leave it off for clearer words."}
            checked={form.important}
            disabled={saving}
            onChange={(important) => set({ important })}
          />
        </form>
      </Dialog>
      <ConfirmDialog open={leaving} onClose={() => setLeaving(false)} title="Close without saving?" confirmLabel="Close without saving" busyLabel="Closing…" destructive onConfirm={async () => onClose()}>
        Your changes to the {name} are lost.
      </ConfirmDialog>
    </>
  );
}
