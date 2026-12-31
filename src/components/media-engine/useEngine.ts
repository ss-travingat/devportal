"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import type { BenchmarkData, EngineAsset, EngineJob, EngineStats, OrphanScanResult } from "@/types/media";
import { ask, PAGE_SIZE, post } from "./engine";

const KEY = "media-engine";
const API = "/api/media-engine";

interface Listed<Row> {
  count: number;
  results: Row[];
}

/** Follows a value once it has stopped changing, so typing sends one search and not one for each letter. */
export function useSettled<T>(value: T, wait = 300): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), wait);
    return () => clearTimeout(timer);
  }, [value, wait]);
  return settled;
}

export const useStats = (live: boolean) => useQuery({ queryKey: [KEY, "stats"], queryFn: () => ask<EngineStats>(`${API}/stats`), refetchInterval: live && 5000 });

/** One page of a list on the server. Empty filters are left out. */
export function useList<Row>(path: "queue" | "assets" | "recycle-bin", filters: Record<string, string>, refetchInterval: number | false = false) {
  const query = new URLSearchParams({ page_size: String(PAGE_SIZE) });
  for (const [name, value] of Object.entries(filters)) if (value) query.set(name, value);
  return useQuery({
    queryKey: [KEY, path, query.toString()],
    queryFn: async (): Promise<Listed<Row>> => {
      const data = await ask<Listed<Row> | Row[]>(`${API}/${path}?${query}`);
      return Array.isArray(data) ? { count: data.length, results: data } : { count: data.count ?? data.results.length, results: data.results };
    },
    refetchInterval,
    placeholderData: keepPreviousData,
  });
}

export const useBenchmarks = () => useQuery({ queryKey: [KEY, "benchmarks"], queryFn: () => ask<BenchmarkData>(`${API}/benchmarks`) });

export const useFile = (id: string, initial?: EngineAsset) =>
  useQuery({ queryKey: [KEY, "file", id], queryFn: () => ask<EngineAsset>(`${API}/assets/${encodeURIComponent(id)}`), enabled: !!id, placeholderData: initial, refetchInterval: ({ state }) => (state.data?.jobs?.some(isBusy) ? 3000 : false) });

const isBusy = (job: EngineJob) => ["PENDING", "PROCESSING", "RETRYING"].includes(job.status);

const lastScan = async () => {
  const result = await ask<OrphanScanResult & { pending?: boolean }>(`${API}/orphans?cached_only=1`);
  return result.pending ? null : result;
};

/** The storage scan: the last result, and a new one. It runs on the server and can take minutes. */
export function useStorageScan(open: boolean) {
  const client = useQueryClient();
  const last = useQuery({ queryKey: [KEY, "orphans"], queryFn: lastScan, enabled: open });
  const scan = useMutation({
    mutationFn: async () => {
      const before = (await lastScan())?.scannedAt ?? null;
      await ask(`${API}/orphans`, post());
      const until = Date.now() + 5 * 60_000;
      while (Date.now() < until) {
        await new Promise((next) => setTimeout(next, 3000));
        const result = await lastScan();
        if (result && result.scannedAt !== before) return result;
      }
      throw new Error("The scan didn't finish within 5 minutes. The maintenance worker may be stopped.");
    },
    onSuccess: (result) => client.setQueryData([KEY, "orphans"], result),
  });
  return { last, scan };
}

/** The changes. Each one throws with what went wrong, and refreshes every list and number when it worked. */
export function useChanges() {
  const client = useQueryClient();
  const refresh = () => client.invalidateQueries({ queryKey: [KEY] });
  const send = async <T,>(path: string, init: RequestInit = post()) => {
    const answer = await ask<T>(`${API}/${path}`, init);
    void refresh();
    return answer;
  };
  const DELETE = { method: "DELETE" };
  return {
    refresh,
    retry: (job: string) => send(`queue/${job}/retry`),
    retryAll: () => send<{ count?: number }>("queue/retry-all"),
    fixStuck: () => send<{ reconciled_success?: number; marked_failed?: number }>("queue/reconcile-stale"),
    deleteJob: (job: string) => send(`queue/${job}`, DELETE),
    deleteFailed: () => send<{ jobs_purged?: number; assets_purged?: number }>("queue/purge-failed"),
    optimiseOld: () => send("actions/scan-unoptimized"),
    makeThumbnails: () => send("actions/scan-missing-thumbnails"),
    reprocess: (file: string) => send(`assets/${file}/reprocess`),
    moveToBin: (file: string) => send(`assets/${file}`, DELETE),
    restore: (file: string) => send(`assets/${file}/restore`),
    deleteForGood: (file: string) => send(`assets/${file}/hard-delete`, DELETE),
    emptyBin: () => send<{ status?: string }>("recycle-bin", DELETE),
    deleteUnused: (keys: string[]) =>
      send<{ deleted_count?: number; skipped_referenced?: number }>("orphans", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ keys }) }),
  };
}
export type Changes = ReturnType<typeof useChanges>;
