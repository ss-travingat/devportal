"use client";

import { Eye, RefreshCw, RotateCcw, Sparkles, Trash2, Wrench, Images } from "lucide-react";
import { DataTable, dateTime, EmptyState, fileStatus, Menu, Pagination, SearchField, Select, StatusTag, Switch, type Column } from "@/components/ui";
import { Button, Text } from "@/design-system";
import { useAddress, useSearchText } from "@/lib/use-address";
import type { EngineJob } from "@/types/media";
import { canRetry, hasFailed, jobName, PAGE_SIZE, saved, sizes, took } from "./engine";
import type { TabProps } from "./MediaEngineView";
import { FileName, Loaded, None, TwoLines } from "./parts";
import { SpeedSection } from "./SpeedSection";
import { useList, useSettled } from "./useEngine";
import styles from "./engine.module.css";

const STATUSES = [
  { value: "", label: "All statuses" },
  { value: "PROCESSING", label: "Processing" },
  { value: "PENDING", label: "Waiting" },
  { value: "FAILURE", label: "Failed" },
  { value: "SUCCESS", label: "Done" },
];
const TYPES = [
  { value: "", label: "All types" },
  { value: "IMAGE_PROCESSING", label: "Photos" },
  { value: "VIDEO_PROCESSING", label: "Videos" },
];
const ORDERS = [
  { value: "", label: "Processing first" },
  { value: "-created_at", label: "Newest first" },
  { value: "created_at", label: "Oldest first" },
];

export function QueueTab({ questions, changes, ask, run, open, live, onLive, busy }: TabProps & { live: boolean; onLive: (live: boolean) => void; /** Something is being processed: look more often. */ busy: boolean }) {
  const { params, change } = useAddress();
  const get = (name: string) => params.get(name) ?? "";
  const page = Math.max(1, Number(get("page")) || 1);
  const [text, type] = useSearchText(get("q"), (q) => change({ q }));
  const search = useSettled(get("q").trim());
  const filtering = !!(get("q").trim() || get("status") || get("type"));
  const list = useList<EngineJob>("queue", { page: String(page), search, status: get("status"), job_type: get("type"), ordering: get("sort") }, live && (busy ? 3000 : 6000));
  const clear = () => {
    type("");
    change({ q: "", status: "", type: "" });
  };

  const columns: Column<EngineJob>[] = [
    { key: "file", header: "File", kind: "main", cell: (job) => <FileName url={job.media_url} video={job.media_type === "VIDEO"} name={job.media_filename || "File without a name"} under={hasFailed(job) ? job.error_message : undefined} /> },
    { key: "type", header: "Type", extra: true, cell: (job) => jobName(job.job_type) },
    { key: "status", header: "Status", cell: (job) => <StatusTag status={fileStatus(job.status)} /> },
    { key: "size", header: "Size", cell: (job) => (job.original_size ? <TwoLines under={saved(job.original_size, job.optimized_size)}>{sizes(job.original_size, job.optimized_size)}</TwoLines> : <None />) },
    { key: "took", header: "Took", extra: true, cell: (job) => took(job.duration_seconds) || <None>Not finished</None> },
    { key: "added", header: "Added", cell: (job) => dateTime(job.created_at) },
    {
      key: "actions",
      header: "Actions",
      kind: "actions",
      cell: (job) => (
        <Menu
          label={`Actions for ${job.media_filename || job.id}`}
          items={[
            { label: "Details and log", icon: <Eye size={16} />, onSelect: () => open(job.media_id) },
            ...(canRetry(job) ? [{ label: "Try again", icon: <RotateCcw size={16} />, onSelect: () => run(() => changes.retry(job.id), "The job is in the queue again") }] : []),
            { label: "Delete job", icon: <Trash2 size={16} />, destructive: true, separated: true, onSelect: () => ask(questions.deleteJob(job)) },
          ]}
        />
      ),
    },
  ];

  return (
    <>
      <section aria-label="Queue">
        <div className={styles.filters}>
          <SearchField label="Search the queue" placeholder="Search file names and errors" value={text} onChange={type} />
          <Select label="Status" labelHidden value={get("status")} options={STATUSES} onChange={(e) => change({ status: e.target.value })} />
          <Select label="Type" labelHidden value={get("type")} options={TYPES} onChange={(e) => change({ type: e.target.value })} />
          <Select label="Order" labelHidden value={get("sort")} options={ORDERS} onChange={(e) => change({ sort: e.target.value })} />
        </div>
        <div className={styles.under}>
          <div role="status">
            <Text variant="text-sm" color="color-white-400">
              {list.data ? `${list.data.count.toLocaleString("en-US")} ${list.data.count === 1 ? "job" : "jobs"}` : ""}
            </Text>
          </div>
          <div className={styles.view}>
            <Switch label="Live updates" checked={live} onChange={onLive} />
            <Menu
              label="Queue actions"
              items={[
                { label: "Refresh", icon: <RefreshCw size={16} />, onSelect: () => void changes.refresh() },
                { label: "Try all failed jobs again", icon: <RotateCcw size={16} />, separated: true, onSelect: () => ask(questions.retryAll()) },
                { label: "Fix stuck jobs", icon: <Wrench size={16} />, onSelect: () => ask(questions.fixStuck()) },
                { label: "Optimise older files", icon: <Sparkles size={16} />, onSelect: () => ask(questions.optimiseOld()) },
                { label: "Make missing thumbnails", icon: <Images size={16} />, onSelect: () => ask(questions.makeThumbnails()) },
                { label: "Delete all failed jobs", icon: <Trash2 size={16} />, destructive: true, separated: true, onSelect: () => ask(questions.deleteFailed()) },
              ]}
            />
          </div>
        </div>
        <Loaded query={list} what="the queue">
          {({ results, count }) =>
            results.length ? (
              <>
                <DataTable label="Jobs" columns={columns} rows={results} rowKey={(job) => job.id} onOpen={(job) => open(job.media_id)} empty="No jobs" />
                <Pagination page={page} pageSize={PAGE_SIZE} total={count} onChange={(to) => change({ page: String(to) })} />
              </>
            ) : filtering ? (
              <EmptyState title="No job matches these filters" action={<Button label="Clear filters" size="sm" variant="secondary" onPress={clear} />} />
            ) : (
              <EmptyState title="The queue is empty">New uploads appear here while they are being processed.</EmptyState>
            )
          }
        </Loaded>
      </section>
      <SpeedSection />
    </>
  );
}
