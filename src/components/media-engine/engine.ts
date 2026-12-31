import { fileSize, formatDuration } from "@/lib/media-utils";
import type { EngineAsset, EngineJob } from "@/types/media";

export const PAGE_SIZE = 20;

/** The answer of an API route. Failed, or marked offline (zeros and empty lists that aren't real): an error. */
export async function ask<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, { cache: "no-store", ...init });
  const data = response.status === 204 ? {} : await response.json().catch(() => ({}));
  if (data?.is_offline) throw new Error("The server can't be reached. Try again in a moment.");
  if (!response.ok) throw new Error(data?.error || `That didn't work (${response.status}). Try again.`);
  return data as T;
}

export const post = (body?: unknown): RequestInit =>
  body === undefined ? { method: "POST" } : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) };

export const files = (count: number) => `${count.toLocaleString("en-US")} ${count === 1 ? "file" : "files"}`;

const FAILED = ["FAILURE", "ERROR"];
export const hasFailed = (job: { status: string }) => FAILED.includes(job.status);
/** The ones the backend agrees to run again. */
export const canRetry = (job: EngineJob) => (hasFailed(job) || job.status === "RETRYING") && job.job_type !== "RAW_CLEANUP";

const KINDS: Record<string, string> = { IMAGE: "Photo", VIDEO: "Video" };
export const kindOf = (type: string | undefined) => (type ? (KINDS[type] ?? type) : "");

const JOBS: Record<string, string> = {
  IMAGE_PROCESSING: "Photo",
  VIDEO_PROCESSING: "Video",
  THUMBNAIL_PROCESSING: "Thumbnails",
  RAW_CLEANUP: "Original clean-up",
};
export const jobName = (type: string) => JOBS[type] ?? type;

export const saved = (before?: number | null, after?: number | null) => (before && after && before > after ? `${Math.round((1 - after / before) * 100)}% smaller` : "");

/** "4.2 MB to 410 KB". */
export const sizes = (before?: number | null, after?: number | null) => [fileSize(before), fileSize(after)].filter(Boolean).join(" to ");

/** "" when it hasn't finished. */
export const took = (seconds?: number | null) => (seconds === null || seconds === undefined ? "" : formatDuration(seconds).replace(/(\d)(ms|s|m)\b/g, "$1 $2"));

export const nameOf = (file: EngineAsset) => file.original?.filename || "File without a name";

export const newestFirst = (jobs: EngineJob[] = []) => [...jobs].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));

export interface Version {
  id: string;
  label: string;
  url: string | null;
  size: string;
  dimensions: string;
  format: string;
  quality?: number | null;
}

const by = (width?: number | null, height?: number | null) => (width && height ? `${width} x ${height}` : "");

/** What is stored of one file: the version the site uses, the original, and the thumbnails. */
export function versionsOf(file: EngineAsset): Version[] {
  const { original, optimized } = file;
  // Only a job knows how large the thumbnails are.
  const measured = file.jobs?.find((job) => job.thumbnails?.length)?.thumbnails ?? [];
  const thumbnails = measured.length ? measured : (file.thumbnails ?? []).map((one) => ({ ...one, file_size: null, width: null, height: null }));
  return [
    ...(optimized ? [{ id: "optimized", label: "Optimised", url: optimized.url, size: fileSize(optimized.file_size), dimensions: by(optimized.width, optimized.height), format: optimized.content_type ?? "", quality: optimized.quality }] : []),
    ...(original ? [{ id: "original", label: "Original", url: original.url ?? null, size: fileSize(original.size), dimensions: by(original.width, original.height), format: original.content_type }] : []),
    ...thumbnails.map((one) => ({ id: `thumb-${one.size}`, label: `Thumbnail ${one.size}`, url: one.url, size: fileSize(one.file_size), dimensions: by(one.width, one.height), format: "", quality: one.quality })),
  ];
}
