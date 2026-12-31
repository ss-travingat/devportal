"use client";

import { Eye, RefreshCw, Trash2 } from "lucide-react";
import { DataTable, dateTime, EmptyState, fileStatus, FilterTabs, Menu, Pagination, SearchField, Select, StatusTag, type Column } from "@/components/ui";
import { Button, Text } from "@/design-system";
import { useAddress, useSearchText } from "@/lib/use-address";
import type { EngineAsset } from "@/types/media";
import { files, kindOf, nameOf, PAGE_SIZE, saved, sizes } from "./engine";
import type { TabProps } from "./MediaEngineView";
import { FileName, Loaded, None, Thumb, thumbOf, TwoLines } from "./parts";
import { followedBy } from "./questions";
import { useList, useSettled } from "./useEngine";
import styles from "./engine.module.css";

const TYPES = [
  { value: "", label: "All types" },
  { value: "IMAGE", label: "Photos" },
  { value: "VIDEO", label: "Videos" },
];
const STATUSES = [
  { value: "", label: "All statuses" },
  { value: "DONE", label: "Done" },
  { value: "PROCESSING", label: "Processing" },
  { value: "ERROR", label: "Failed" },
];
const ORDERS = [
  { value: "", label: "Newest first" },
  { value: "created_at", label: "Oldest first" },
];

export function LibraryTab({ questions, changes, ask, run, open }: TabProps) {
  const { params, change } = useAddress();
  const get = (name: string) => params.get(name) ?? "";
  const page = Math.max(1, Number(get("page")) || 1);
  const [text, type] = useSearchText(get("q"), (q) => change({ q }));
  const search = useSettled(get("q").trim());
  const filtering = !!(get("q").trim() || get("status") || get("type"));
  const asList = get("view") === "list";
  const list = useList<EngineAsset>("assets", { page: String(page), search, status: get("status"), media_type: get("type"), ordering: get("sort") || "-created_at" });
  const clear = () => {
    type("");
    change({ q: "", status: "", type: "" });
  };

  const menu = (file: EngineAsset) => (
    <Menu
      label={`Actions for ${nameOf(file)}`}
      items={[
        { label: "Details and log", icon: <Eye size={16} />, onSelect: () => open(file) },
        { label: "Process again", icon: <RefreshCw size={16} />, onSelect: () => run(() => changes.reprocess(file.id), `${nameOf(file)} is in the queue`) },
        {
          label: "Move to recycle bin",
          icon: <Trash2 size={16} />,
          destructive: true,
          separated: true,
          // The last file of the last page: that page is gone too.
          onSelect: () => ask(followedBy(questions.moveToBin(file), () => page > 1 && list.data?.results.length === 1 && change({ page: String(page - 1) }))),
        },
      ]}
    />
  );
  const columns: Column<EngineAsset>[] = [
    { key: "file", header: "File", kind: "main", cell: (file) => <FileName {...thumbOf(file)} name={nameOf(file)} /> },
    { key: "type", header: "Type", extra: true, cell: (file) => kindOf(file.media_type) },
    { key: "status", header: "Status", cell: (file) => <StatusTag status={fileStatus(file.status)} /> },
    { key: "size", header: "Size", cell: (file) => (file.original?.size ? <TwoLines under={saved(file.original.size, file.optimized?.file_size)}>{sizes(file.original.size, file.optimized?.file_size)}</TwoLines> : <None />) },
    { key: "dimensions", header: "Dimensions", extra: true, cell: ({ original }) => (original?.width && original.height ? `${original.width} x ${original.height}` : <None />) },
    { key: "added", header: "Added", cell: (file) => dateTime(file.created_at) },
    { key: "actions", header: "Actions", kind: "actions", cell: menu },
  ];

  return (
    <section aria-label="Library">
      <div className={styles.filters}>
        <SearchField label="Search the library" placeholder="Search file names" value={text} onChange={type} />
        <Select label="Type" labelHidden value={get("type")} options={TYPES} onChange={(e) => change({ type: e.target.value })} />
        <Select label="Status" labelHidden value={get("status")} options={STATUSES} onChange={(e) => change({ status: e.target.value })} />
        <Select label="Order" labelHidden value={get("sort")} options={ORDERS} onChange={(e) => change({ sort: e.target.value })} />
      </div>
      <div className={styles.under}>
        <div role="status">
          <Text variant="text-sm" color="color-white-400">
            {list.data ? files(list.data.count) : ""}
          </Text>
        </div>
        <FilterTabs
          label="Show as"
          tabs={[
            { id: "grid", label: "Pictures" },
            { id: "list", label: "List" },
          ]}
          value={asList ? "list" : "grid"}
          onChange={(to) => change({ view: to === "list" ? to : "", page: get("page") })}
        />
      </div>
      <Loaded query={list} what="the library">
        {({ results, count }) =>
          !results.length ? (
            filtering ? (
              <EmptyState title="No file matches these filters" action={<Button label="Clear filters" size="sm" variant="secondary" onPress={clear} />} />
            ) : (
              <EmptyState title="No files yet">Photos and videos appear here once they are uploaded.</EmptyState>
            )
          ) : (
            <>
              {asList ? (
                <DataTable label="Files" columns={columns} rows={results} rowKey={(file) => file.id} onOpen={open} empty="No files" />
              ) : (
                <ul className={styles.grid}>
                  {results.map((file) => (
                    <li key={file.id} className={styles.card}>
                      <button type="button" className={styles.picture} onClick={() => open(file)}>
                        <Thumb {...thumbOf(file)} />
                        <span className={styles.cardName}>{nameOf(file)}</span>
                      </button>
                      <div className={styles.cardFoot}>
                        {file.status === "DONE" ? <TwoLines under={saved(file.original?.size, file.optimized?.file_size)}>{sizes(file.original?.size, file.optimized?.file_size) || <None />}</TwoLines> : <StatusTag status={fileStatus(file.status)} />}
                        {menu(file)}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              <Pagination page={page} pageSize={PAGE_SIZE} total={count} onChange={(to) => change({ page: String(to) })} />
            </>
          )
        }
      </Loaded>
    </section>
  );
}
