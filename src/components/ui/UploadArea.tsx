"use client";

import { Upload } from "lucide-react";
import { useId, useState, type DragEvent } from "react";
import { Text } from "@/design-system";
import styles from "./UploadArea.module.css";

/** Drop files on it, or press it to choose them. */
export function UploadArea({
  label,
  hint,
  accept,
  multiple = false,
  progress,
  onFiles,
}: {
  /** What to do, such as "Drop photos here, or choose them". */
  label: string;
  /** What is allowed and where it goes. */
  hint?: string;
  /** Limits the file picker. Dropped files are not checked against it, so check them in onFiles. */
  accept?: string;
  multiple?: boolean;
  /** While files are being sent: what it says and how far it is, from 0 to 100. No new files are taken meanwhile. */
  progress?: { label: string; percent: number } | null;
  onFiles: (files: File[]) => void;
}) {
  const id = useId();
  const [over, setOver] = useState(false);
  const busy = !!progress;

  const take = (files: FileList | null) => {
    if (busy || !files?.length) return;
    onFiles(multiple ? [...files] : [files[0]]);
  };
  const drag = (e: DragEvent, isOver: boolean) => {
    // Without this the browser opens the file instead of handing it over.
    e.preventDefault();
    // Moving onto the words inside also counts as leaving the box.
    if (!isOver && e.currentTarget.contains(e.relatedTarget as Node | null)) return;
    setOver(isOver && !busy);
  };

  return (
    <div
      className={styles.area}
      data-over={over}
      data-busy={busy}
      onDragEnter={(e) => drag(e, true)}
      onDragOver={(e) => drag(e, true)}
      onDragLeave={(e) => drag(e, false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        take(e.dataTransfer.files);
      }}
    >
      <input
        id={id}
        type="file"
        accept={accept}
        multiple={multiple}
        disabled={busy}
        aria-describedby={hint ? `${id}-hint` : undefined}
        className={styles.native}
        onChange={(e) => {
          take(e.target.files);
          // So the same file can be chosen again.
          e.target.value = "";
        }}
      />
      <Upload size={24} aria-hidden />
      <div className={styles.words}>
        <label htmlFor={id} className={styles.label}>
          {label}
        </label>
        {hint && (
          <span id={`${id}-hint`} className={styles.hint}>
            {hint}
          </span>
        )}
      </div>
      {progress && (
        <div className={styles.progress}>
          <div role="progressbar" aria-label={progress.label} aria-valuenow={progress.percent} aria-valuemin={0} aria-valuemax={100} className={styles.bar}>
            <span style={{ width: `${progress.percent}%` }} />
          </div>
          <Text variant="text-xs" color="color-white-300" align="center">
            {progress.label}
          </Text>
        </div>
      )}
    </div>
  );
}
