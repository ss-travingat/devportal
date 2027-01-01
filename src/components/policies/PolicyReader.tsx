"use client";

import { Download, Pencil, Send } from "lucide-react";
import { useState } from "react";
import { dateOnly, useIsPhone } from "@/components/ui";
import { DocText } from "@/components/ui/doc/DocText";
import { Button, Dialog, Text } from "@/design-system";
import { blanks, type PolicyRow } from "./policies";
import styles from "./policies.module.css";

async function download(row: PolicyRow) {
  const { policyPdf } = await import("@/lib/policy-pdf");
  policyPdf(row.name, `Version ${row.number}, ${row.version ? dateOnly(row.version) : "draft"}`, row.text).save(`travingat-${row.id}-${row.number}${row.version ? "" : "-draft"}.pdf`);
}

function about(row: PolicyRow, canPublish: boolean) {
  if (row.version) return `${dateOnly(row.version)}, ${row.status.label.toLowerCase()}`;
  const left = blanks(row.text).length;
  const before = left ? `${left} ${left === 1 ? "blank" : "blanks"} to fill in before it can be published.` : canPublish ? "" : "Only a super admin can publish it.";
  return `Draft, not published. ${before}`.trim();
}

/** One version's text, in a popup. A draft can be changed and published from here. */
export function PolicyReader({
  row,
  canPublish,
  onEdit,
  onPublish,
  onClose,
}: {
  row: PolicyRow | null;
  canPublish: boolean;
  onEdit: (row: PolicyRow) => void;
  onPublish: (row: PolicyRow) => void;
  onClose: () => void;
}) {
  const phone = useIsPhone();
  // Its text stays while the popup closes.
  const [shown, setShown] = useState(row);
  if (row && row !== shown) setShown(row);
  const size = { size: "md", grow: phone } as const;
  return (
    <Dialog
      open={!!row}
      onClose={onClose}
      title={shown ? `${shown.name} ${shown.number}` : ""}
      description={shown ? about(shown, canPublish) : undefined}
      layout={phone ? "phone" : "desktop"}
      width={760}
      footer={
        shown && (
          <div className={styles.buttons}>
            <Button label="Download PDF" variant="secondary" {...size} iconStart={<Download size={18} />} onPress={() => download(shown)} />
            {!shown.version && <Button label="Edit" variant="secondary" {...size} iconStart={<Pencil size={18} />} onPress={() => onEdit(shown)} />}
            {!shown.version && canPublish && <Button label="Publish" {...size} iconStart={<Send size={18} />} disabled={blanks(shown.text).length > 0} onPress={() => onPublish(shown)} />}
          </div>
        )
      }
    >
      {shown && (
        <>
          {shown.kind !== "First version" && (
            <section className={styles.changed} aria-label="What changed">
              <Text variant="text-sm" weight="semibold">
                What changed
              </Text>
              <ul className={styles.summary}>
                {shown.summary.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </section>
          )}
          <DocText>{shown.text}</DocText>
        </>
      )}
    </Dialog>
  );
}
