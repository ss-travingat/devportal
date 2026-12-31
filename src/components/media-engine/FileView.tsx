"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ErrorState, LoadingState, Page, PageHeader, ServerNotice, ServerSwitch } from "@/components/ui";
import { Button, Text, TextLink } from "@/design-system";
import { changeServer, useServer } from "@/lib/use-server";
import { nameOf } from "./engine";
import { FileDetails } from "./FileDetails";
import { useNotice } from "./FilePanel";
import { AskFirst } from "./parts";
import { questionsFor, type Question } from "./questions";
import { useChanges, useFile } from "./useEngine";
import styles from "./engine.module.css";

/** One file on a page of its own, for links. */
export function FileView({ id }: { id: string }) {
  const server = useServer();
  const router = useRouter();
  const { data: file, isError, isFetching, refetch } = useFile(id);
  const changes = useChanges();
  const { notice, busy, run } = useNotice();
  const [question, setQuestion] = useState<Question | null>(null);
  return (
    <div className="ds">
      <Page>
        <div className={styles.back}>
          <TextLink label="Media engine" tone="soft" href="/media-engine" />
        </div>
        <PageHeader
          title={file ? nameOf(file) : "File"}
          actions={
            <>
              <ServerSwitch value={server} onChange={changeServer} />
              {file && (
                <>
                  <Button label="Move to bin" size="sm" variant="secondary" disabled={busy} onPress={() => setQuestion(questionsFor(server, changes).moveToBin(file))} />
                  <Button label="Process again" size="sm" disabled={busy} onPress={() => run(() => changes.reprocess(file.id), "The file is in the queue.")} />
                </>
              )}
            </>
          }
        />
        <div className={styles.top}>
          <ServerNotice server={server} />
          {notice && (
            <div role={notice.error ? "alert" : "status"}>
              <Text variant="text-sm" color={notice.error ? "color-danger-300" : "color-white-200"}>
                {notice.text}
              </Text>
            </div>
          )}
        </div>
        {file ? (
          <div className={styles.wide}>
            <FileDetails file={file} busy={busy} onRetry={(job) => run(() => changes.retry(job.id), "The job is in the queue again.")} />
          </div>
        ) : isError ? (
          <>
            <ErrorState title="This file couldn't be loaded" onRetry={() => refetch()} retrying={isFetching} />
            <div className={styles.summary}>
              <Text variant="text-sm" color="color-white-400">
                It may be in the recycle bin, deleted, or on the other server.
              </Text>
            </div>
          </>
        ) : (
          <LoadingState label="Loading the file" />
        )}
      </Page>
      <AskFirst question={question} onClose={() => setQuestion(null)} onDone={() => router.push("/media-engine?tab=bin")} />
    </div>
  );
}
