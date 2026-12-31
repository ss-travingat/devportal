"use client";

import { Eye, RotateCcw, Trash2 } from "lucide-react";
import { DataTable, dateTime, EmptyState, Menu, Pagination, type Column } from "@/components/ui";
import { Button, Text } from "@/design-system";
import { fileSize } from "@/lib/media-utils";
import { useAddress } from "@/lib/use-address";
import type { EngineAsset } from "@/types/media";
import { files, kindOf, nameOf, PAGE_SIZE } from "./engine";
import { BinPanel } from "./FilePanel";
import type { TabProps } from "./MediaEngineView";
import { FileName, Loaded, None, thumbOf } from "./parts";
import { followedBy } from "./questions";
import { useList } from "./useEngine";
import styles from "./engine.module.css";

export function BinTab({ questions, changes, ask, run, open }: TabProps) {
  const { params, change } = useAddress();
  const page = Math.max(1, Number(params.get("page")) || 1);
  const list = useList<EngineAsset>("recycle-bin", { page: String(page) });
  const keepPage = { page: params.get("page") ?? "" };
  // The last file of the last page: that page is gone too.
  const leave = () => page > 1 && list.data?.results.length === 1 && change({ page: String(page - 1) });
  const restore = (file: EngineAsset) => {
    change({ file: "", ...keepPage });
    run(async () => {
      await changes.restore(file.id);
      leave();
    }, `${nameOf(file)} is back in the library`);
  };
  const askDelete = (file: EngineAsset) => ask(followedBy(questions.deleteForGood(file), leave));

  const columns: Column<EngineAsset>[] = [
    { key: "file", header: "File", kind: "main", cell: (file) => <FileName {...thumbOf(file)} name={nameOf(file)} /> },
    { key: "type", header: "Type", extra: true, cell: (file) => kindOf(file.media_type) },
    { key: "size", header: "Size", cell: (file) => fileSize(file.original?.size) || <None /> },
    { key: "deleted", header: "Deleted", cell: (file) => dateTime(file.deleted_at) },
    { key: "why", header: "Reason", extra: true, cell: (file) => file.delete_reason || <None>Not written down</None> },
    {
      key: "actions",
      header: "Actions",
      kind: "actions",
      cell: (file) => (
        <Menu
          label={`Actions for ${nameOf(file)}`}
          items={[
            { label: "Details", icon: <Eye size={16} />, onSelect: () => open(file) },
            { label: "Restore", icon: <RotateCcw size={16} />, onSelect: () => restore(file) },
            { label: "Delete for good", icon: <Trash2 size={16} />, destructive: true, separated: true, onSelect: () => askDelete(file) },
          ]}
        />
      ),
    },
  ];

  return (
    <section aria-label="Recycle bin">
      <Loaded query={list} what="the recycle bin">
        {({ results, count }) =>
          results.length ? (
            <>
              <div className={styles.under}>
                <Text variant="text-sm" color="color-white-400">
                  {`${files(count)}. They stay here until someone deletes them for good.`}
                </Text>
                <Button label="Empty recycle bin" size="sm" variant="secondary" onPress={() => ask(followedBy(questions.emptyBin(count), () => change({ page: "" })))} />
              </div>
              <DataTable label="Deleted files" columns={columns} rows={results} rowKey={(file) => file.id} onOpen={open} empty="No files" />
              <Pagination page={page} pageSize={PAGE_SIZE} total={count} onChange={(to) => change({ page: String(to) })} />
              <BinPanel file={results.find((file) => file.id === params.get("file"))} onClose={() => change({ file: "", ...keepPage })} onRestore={restore} onDelete={askDelete} />
            </>
          ) : (
            <EmptyState title="The recycle bin is empty">Files moved here from the library can be restored.</EmptyState>
          )
        }
      </Loaded>
    </section>
  );
}
