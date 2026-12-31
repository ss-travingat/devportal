"use client";

import { DataTable, dateTime, type Column } from "@/components/ui";
import { Text } from "@/design-system";
import { fileSize } from "@/lib/media-utils";
import type { BenchmarkBatch, BenchmarkData } from "@/types/media";
import { files, took } from "./engine";
import { Loaded, None, TwoLines } from "./parts";
import { useBenchmarks } from "./useEngine";
import styles from "./engine.module.css";

type Format = BenchmarkData["global"]["format_breakdown"][number];

const BATCHES: Column<BenchmarkBatch>[] = [
  { key: "who", header: "Uploaded by", kind: "main", cell: (batch) => <TwoLines under={dateTime(batch.start_time)}>{batch.user_handle || "Unknown"}</TwoLines> },
  { key: "count", header: "Files", cell: (batch) => batch.image_count.toLocaleString("en-US") },
  { key: "all", header: "All together", cell: (batch) => took(batch.total_duration_seconds) || <None>Not finished</None> },
  { key: "each", header: "For each file", cell: (batch) => took(batch.avg_per_image) || <None>Not finished</None> },
];
const FORMATS: Column<Format>[] = [
  { key: "format", header: "Format", kind: "main", cell: (format) => format.original_content_type || "Unknown" },
  { key: "count", header: "Files", cell: (format) => format.count.toLocaleString("en-US") },
  { key: "size", header: "Size", cell: (format) => fileSize(format.total_size) || <None /> },
];

/** How fast the last uploads were processed, and what people upload. */
export function SpeedSection() {
  const benchmarks = useBenchmarks();
  return (
    <section aria-label="Speed" className={styles.speed}>
      <Text as="h2" variant="h7">
        Speed
      </Text>
      <Loaded query={benchmarks} what="the speed">
        {({ global, recent_batches }) => (
          <div className={styles.columns}>
            <div className={styles.stack}>
              <Text variant="text-sm" color="color-white-400">
                How long the last uploads took
              </Text>
              <DataTable label="Last uploads" columns={BATCHES} rows={recent_batches} rowKey={(batch) => batch.batch_id} empty="No uploads measured yet" />
            </div>
            <div className={styles.stack}>
              <Text variant="text-sm" color="color-white-400">
                {`What was uploaded: ${files(global.total_assets)}`}
              </Text>
              <DataTable label="Formats" columns={FORMATS} rows={global.format_breakdown} rowKey={(format) => format.original_content_type} empty="No files yet" />
            </div>
          </div>
        )}
      </Loaded>
    </section>
  );
}
