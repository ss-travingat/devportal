"use client";

import type { UseMutationResult, UseQueryResult } from "@tanstack/react-query";
import { ExternalLink, Trash2 } from "lucide-react";
import { useState } from "react";
import { Checkbox, DataTable, dateTime, EmptyState, LoadingState, Menu, Pagination, SearchField, Totals, type Column } from "@/components/ui";
import { Button, Text } from "@/design-system";
import { fileSize } from "@/lib/media-utils";
import { useAddress, useSearchText } from "@/lib/use-address";
import type { OrphanFile, OrphanScanResult } from "@/types/media";
import { files } from "./engine";
import type { TabProps } from "./MediaEngineView";
import { FileName, Loaded, None } from "./parts";
import { followedBy } from "./questions";
import styles from "./engine.module.css";

const ON_A_PAGE = 50;
const nameIn = (file: OrphanFile) => file.key.split("/").pop() || file.key;

/** Files in storage that nothing uses any more. */
export function CleanupTab({ questions, ask, last, scan }: TabProps & { last: UseQueryResult<OrphanScanResult | null>; scan: UseMutationResult<OrphanScanResult, Error, void> }) {
  const { params, change } = useAddress();
  const [text, type] = useSearchText(params.get("q") ?? "", (q) => change({ q }));
  const [chosen, setChosen] = useState<string[]>([]);
  const start = () => {
    setChosen([]);
    scan.mutate();
  };
  // After deleting, the server forgets the old scan: a new one shows what is really left.
  const askDelete = (some: OrphanFile[]) => ask(followedBy(questions.deleteUnused(some), start));
  const scanButton = (label: string) => <Button label={label} size="sm" variant="secondary" onPress={start} />;

  if (scan.isPending)
    return (
      <section aria-label="Storage cleanup">
        <LoadingState label="Comparing every file in storage with what is in use. This can take a few minutes" />
      </section>
    );
  return (
    <section aria-label="Storage cleanup">
      {scan.isError && (
        <div role="alert" className={`${styles.stale} ${styles.staleList}`}>
          <Text variant="text-sm">{`The scan failed. ${scan.error.message}`}</Text>
        </div>
      )}
      <Loaded query={last} what="the last scan">
        {(result) => {
          if (!result)
            return (
              <EmptyState title="Find files nobody uses" action={scanButton("Scan storage")}>
                Uploads can stay behind when a draft is left or a profile is deleted. A scan only looks; you choose what to delete.
              </EmptyState>
            );
          const q = (params.get("q") ?? "").trim().toLowerCase();
          const found = result.orphans.filter((file) => file.key.toLowerCase().includes(q));
          // Only what the search still shows can be deleted, so nothing hidden goes with it.
          const picked = found.filter((file) => chosen.includes(file.key));
          const pages = Math.max(1, Math.ceil(found.length / ON_A_PAGE));
          const page = Math.min(pages, Math.max(1, Number(params.get("page")) || 1));
          const columns: Column<OrphanFile>[] = [
            {
              key: "file",
              header: "File",
              kind: "main",
              cell: (file) => (
                <span className={styles.pick}>
                  <Checkbox label={`Choose ${nameIn(file)}`} labelHidden checked={chosen.includes(file.key)} onChange={(on) => setChosen(on ? [...chosen, file.key] : chosen.filter((key) => key !== file.key))} />
                  <FileName url={file.url} name={nameIn(file)} under={file.key} />
                </span>
              ),
            },
            { key: "size", header: "Size", cell: (file) => fileSize(file.size) || <None /> },
            { key: "changed", header: "Last changed", cell: (file) => dateTime(file.lastModified) || <None /> },
            {
              key: "actions",
              header: "Actions",
              kind: "actions",
              cell: (file) => (
                <Menu
                  label={`Actions for ${nameIn(file)}`}
                  items={[
                    ...(file.url ? [{ label: "Open file", icon: <ExternalLink size={16} />, href: file.url, newTab: true }] : []),
                    { label: "Delete file", icon: <Trash2 size={16} />, destructive: true, separated: !!file.url, onSelect: () => askDelete([file]) },
                  ]}
                />
              ),
            },
          ];
          return (
            <>
              <Totals
                items={[
                  { label: "In storage", value: result.totalR2 },
                  { label: "Not used", value: result.totalOrphaned },
                  { label: "Space they take", value: fileSize(result.totalOrphanedBytes) || "0 B" },
                ]}
              />
              <div className={styles.under}>
                <Text variant="text-sm" color="color-white-400">
                  {`Scanned ${dateTime(result.scannedAt) || "earlier"}.${result.minAgeHours ? ` Files from the last ${result.minAgeHours} hours are never listed.` : ""}`}
                </Text>
                {scanButton("Scan again")}
              </div>
              {!result.orphans.length ? (
                <EmptyState title="Every file in storage is in use" />
              ) : (
                <>
                  <SearchField label="Search unused files" placeholder="Search names and folders" value={text} onChange={type} />
                  <div className={styles.under}>
                    <Checkbox
                      label={picked.length ? `${picked.length.toLocaleString("en-US")} of ${files(found.length)} chosen` : `Choose all ${files(found.length)}`}
                      checked={!!found.length && picked.length === found.length}
                      disabled={!found.length}
                      onChange={(on) => setChosen(on ? found.map((file) => file.key) : [])}
                    />
                    {picked.length > 0 && <Button label={`Delete ${files(picked.length)}`} size="sm" variant="secondary" onPress={() => askDelete(picked)} />}
                  </div>
                  <DataTable label="Unused files" columns={columns} rows={found.slice((page - 1) * ON_A_PAGE, page * ON_A_PAGE)} rowKey={(file) => file.key} empty="No file matches this search" />
                  <Pagination page={page} pageSize={ON_A_PAGE} total={found.length} onChange={(to) => change({ page: String(to) })} />
                </>
              )}
            </>
          );
        }}
      </Loaded>
    </section>
  );
}
