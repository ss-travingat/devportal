"use client";

import { useState } from "react";
import { ConfirmDialog, TextField } from "@/components/ui";
import type { PolicyRow } from "./policies";

const today = () => new Date().toISOString().slice(0, 10);

/** Asks for the day a draft starts, and publishes it. */
export function PublishDialog({ row, dev, onPublish, onClose }: { row: PolicyRow; dev: boolean; onPublish: (startsOn: string) => Promise<unknown>; onClose: () => void }) {
  const [startsOn, setStartsOn] = useState(today);
  return (
    <ConfirmDialog
      open
      onClose={onClose}
      title={`Publish ${row.name} ${row.number}?`}
      confirmLabel="Publish"
      busyLabel="Publishing…"
      more={
        <TextField
          label="Starts on"
          type="date"
          min={today()}
          value={startsOn}
          hint={row.important ? "For an important change, choose a day at least a week ahead, so people can read it first." : undefined}
          onChange={(e) => setStartsOn(e.target.value)}
        />
      }
      onConfirm={() => onPublish(startsOn)}
    >
      Anyone can then read it at {dev ? "dev" : "app"}.travingat.com/{row.id}. A published version can&apos;t be changed or deleted, only replaced by a new one.
      {dev && " This is the dev server: the real site stays as it is."}
    </ConfirmDialog>
  );
}
