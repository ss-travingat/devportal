"use client";

import { Upload } from "lucide-react";
import { useState } from "react";
import { FilterTabs, Page, PageHeader, ServerNotice, ServerSwitch, Totals, useToast, type Total } from "@/components/ui";
import { Button, Text } from "@/design-system";
import { fileSize } from "@/lib/media-utils";
import { useAddress } from "@/lib/use-address";
import { changeServer, useServer } from "@/lib/use-server";
import type { EngineAsset, EngineStats } from "@/types/media";
import { BinTab } from "./BinTab";
import { CleanupTab } from "./CleanupTab";
import { FilePanel } from "./FilePanel";
import { LibraryTab } from "./LibraryTab";
import { AskFirst, OutOfDate, Warned } from "./parts";
import { questionsFor, type Question, type Questions } from "./questions";
import { QueueTab } from "./QueueTab";
import { TestUpload } from "./TestUpload";
import { useChanges, useStats, useStorageScan, type Changes } from "./useEngine";
import styles from "./engine.module.css";

const TABS = [
  { id: "queue", label: "Queue" },
  { id: "library", label: "Library" },
  { id: "bin", label: "Recycle bin" },
  { id: "cleanup", label: "Storage cleanup" },
];

/** What each tab gets to work with. */
export interface TabProps {
  questions: Questions;
  changes: Changes;
  /** Asks first, then does it. */
  ask: (question: Question) => void;
  /** Does it at once and says how it went. */
  run: (work: () => Promise<unknown>, done: string) => void;
  /** Shows one file beside the list. */
  open: (file: EngineAsset | string) => void;
}

export function MediaEngineView() {
  const server = useServer();
  const { params, change } = useAddress();
  const toast = useToast();
  const [live, setLive] = useState(true);
  const [question, setQuestion] = useState<Question | null>(null);
  const [testing, setTesting] = useState(false);
  // The row that was pressed, to show while the rest of the file loads.
  const [pressed, setPressed] = useState<EngineAsset | null>(null);
  const stats = useStats(live);
  const changes = useChanges();
  const questions = questionsFor(server, changes);
  const tab = TABS.some(({ id }) => id === params.get("tab")) ? params.get("tab")! : "queue";
  const scan = useStorageScan(tab === "cleanup");

  const open = (file: EngineAsset | string) => {
    setPressed(typeof file === "string" ? null : file);
    change({ file: typeof file === "string" ? file : file.id, page: params.get("page") ?? "" });
  };
  const close = () => change({ file: "", page: params.get("page") ?? "" });
  const props: TabProps = {
    questions,
    changes,
    open,
    ask: (next) => {
      close();
      setQuestion(next);
    },
    run: (work, done) => {
      work().then(
        () => toast({ kind: "success", title: done }),
        (error: Error) => toast({ kind: "error", title: error.message }),
      );
    },
  };

  return (
    <div className="ds">
      <Page>
        <PageHeader
          title="Media engine"
          description="Makes photos and videos small and fast, and keeps every version of them."
          actions={
            <>
              <ServerSwitch value={server} onChange={changeServer} />
              <Button label="Test upload" size="sm" variant="secondary" iconStart={<Upload size={16} />} onPress={() => setTesting(true)} />
            </>
          }
        />
        <div className={styles.top}>
          <ServerNotice server={server} />
          <section aria-label="Totals">
            <Totals items={totals(stats.data, stats.isError)} />
            {stats.data && (
              <div className={styles.summary}>
                <Text variant="text-sm" color="color-white-400">
                  {summary(stats.data)}
                </Text>
              </div>
            )}
          </section>
          {stats.isError && stats.data && <OutOfDate onRetry={changes.refresh} />}
        </div>

        <div className={styles.tabs}>
          {/* Filters, the page and an open file belong to the tab they were set in. */}
          <FilterTabs label="Parts of the Media engine" tabs={TABS} value={tab} onChange={(to) => change({ tab: to === "queue" ? "" : to, q: "", status: "", type: "", sort: "", file: "" })} />
        </div>
        <Warned value={stats.isError && !!stats.data}>
          {tab === "queue" && <QueueTab {...props} live={live} onLive={setLive} busy={!!stats.data && stats.data.job_counts.processing + stats.data.job_counts.pending > 0} />}
          {tab === "library" && <LibraryTab {...props} />}
          {tab === "bin" && <BinTab {...props} />}
          {tab === "cleanup" && <CleanupTab {...props} last={scan.last} scan={scan.scan} />}
        </Warned>
      </Page>

      {/* The recycle bin shows its own: a deleted file can't be asked for by its ID. */}
      {tab !== "bin" && <FilePanel id={params.get("file") ?? ""} initial={pressed ?? undefined} onClose={close} questions={questions} changes={changes} ask={props.ask} />}
      <TestUpload
        open={testing}
        server={server}
        onClose={() => setTesting(false)}
        onAdded={() => {
          void changes.refresh();
          change({ tab: "", q: "", status: "", type: "", sort: "", file: "" });
          toast({ kind: "success", title: "The test file is in the queue" });
        }}
      />
      <AskFirst question={question} onClose={() => setQuestion(null)} onDone={(title) => toast({ kind: "success", title })} />
    </div>
  );
}

function totals(stats: EngineStats | undefined, failed: boolean): Total[] {
  const value = (pick: (stats: EngineStats) => number | string) => (stats ? pick(stats) : failed ? null : undefined);
  return [
    { label: "Files", value: value((s) => s.total_media) },
    { label: "Processing", value: value((s) => s.job_counts.processing) },
    { label: "Waiting", value: value((s) => s.job_counts.pending + (s.job_counts.retrying ?? 0)) },
    { label: "Failed", value: value((s) => s.job_counts.failure) },
    { label: "Done", value: value((s) => s.job_counts.success) },
    { label: "Space saved", value: value((s) => `${s.savings_pct}%`) },
  ];
}

function summary({ images_count, videos_count, original_size, optimized_size, thumb_size }: EngineStats) {
  const n = (count: number, one: string) => `${count.toLocaleString("en-US")} ${one}${count === 1 ? "" : "s"}`;
  const sizes = original_size ? ` ${fileSize(original_size)} became ${fileSize(optimized_size) || "0 B"}${thumb_size ? `, plus ${fileSize(thumb_size)} of thumbnails` : ""}.` : "";
  return `${n(images_count, "photo")} and ${n(videos_count, "video")}.${sizes}`;
}
