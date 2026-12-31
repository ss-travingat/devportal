"use client";

import { useState } from "react";
import { ErrorState, LoadingState, panelFooter, SidePanel, type Notice } from "@/components/ui";
import { Button, TextLink } from "@/design-system";
import type { EngineAsset } from "@/types/media";
import { nameOf } from "./engine";
import { FileDetails } from "./FileDetails";
import type { TabProps } from "./MediaEngineView";
import { useFile } from "./useEngine";
import styles from "./engine.module.css";

/** Runs something and keeps what to say about it. A toast would be hidden behind the panel. */
export function useNotice() {
  const [notice, setNotice] = useState<Notice | null>(null);
  const [busy, setBusy] = useState(false);
  const run = async (work: () => Promise<unknown>, done: string) => {
    setBusy(true);
    setNotice(null);
    try {
      await work();
      setNotice({ text: done });
    } catch (error) {
      setNotice({ text: (error as Error).message, error: true });
    }
    setBusy(false);
  };
  return { notice, busy, run };
}

/** One file beside the list. */
export function FilePanel({ id, initial, onClose, ...rest }: { id: string; initial?: EngineAsset; onClose: () => void } & Pick<TabProps, "questions" | "changes" | "ask">) {
  // A new file starts without the last one's messages.
  return <Panel key={id} id={id} initial={initial?.id === id ? initial : undefined} onClose={onClose} {...rest} />;
}

function Panel({ id, initial, onClose, questions, changes, ask }: Parameters<typeof FilePanel>[0]) {
  const { data: file, isError, isFetching, refetch } = useFile(id, initial);
  const { notice, busy, run } = useNotice();
  return (
    <SidePanel
      open={!!id}
      onClose={onClose}
      title={file ? nameOf(file) : "File"}
      footer={
        file &&
        panelFooter(
          notice,
          <>
            <Button label="Move to bin" variant="secondary" size="md" grow disabled={busy} onPress={() => ask(questions.moveToBin(file))} />
            <Button label="Process again" size="md" grow disabled={busy} onPress={() => run(() => changes.reprocess(file.id), "The file is in the queue.")} />
          </>,
        )
      }
    >
      {file ? (
        <>
          <FileDetails file={file} busy={busy} onRetry={(job) => run(() => changes.retry(job.id), "The job is in the queue again.")} />
          <div className={styles.ownPage}>
            <TextLink label="Open on its own page" href={`/media-engine/${encodeURIComponent(file.id)}`} />
          </div>
        </>
      ) : isError ? (
        <ErrorState title="This file couldn't be loaded" onRetry={() => refetch()} retrying={isFetching} />
      ) : (
        <LoadingState label="Loading the file" />
      )}
    </SidePanel>
  );
}

/** A file in the recycle bin. */
export function BinPanel({ file, onClose, onRestore, onDelete }: { file?: EngineAsset; onClose: () => void; onRestore: (file: EngineAsset) => void; onDelete: (file: EngineAsset) => void }) {
  return (
    <SidePanel
      open={!!file}
      onClose={onClose}
      title={file ? nameOf(file) : ""}
      footer={
        file &&
        panelFooter(
          null,
          <>
            <Button label="Delete for good" variant="secondary" size="md" grow onPress={() => onDelete(file)} />
            <Button label="Restore" size="md" grow onPress={() => onRestore(file)} />
          </>,
        )
      }
    >
      {file && <FileDetails key={file.id} file={file} />}
    </SidePanel>
  );
}
