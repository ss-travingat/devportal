"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ask, post } from "@/components/media-engine/engine";
import type { MediaEngineUpload } from "@/types/media";

const KEY = ["asset-uploads"];
const API = "/api/media-engine";
export const MAX_MB = 25;

const isPicture = (file: File) => file.type.startsWith("image/") || /\.(jpe?g|png|webp|avif|heic|heif|tiff?|bmp|gif|svg)$/i.test(file.name);

/** Why a file can't be uploaded. "" when it can. */
export const refused = (file: File) => (!isPicture(file) ? "it is not a picture" : file.size > MAX_MB * 1024 * 1024 ? `it is larger than ${MAX_MB} MB` : "");

/** An upload that has been processing for longer has stopped: no need to keep asking about it. */
const isRunning = (upload: MediaEngineUpload) => upload.status === "PROCESSING" && Date.now() - Date.parse(upload.created_at ?? "") < 10 * 60_000;

/** Straight to storage, with how far it is. Only XMLHttpRequest can tell. */
const store = (url: string, file: File, type: string, onProgress: (part: number) => void) =>
  new Promise<void>((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open("PUT", url);
    request.setRequestHeader("Content-Type", type);
    request.upload.onprogress = (event) => event.lengthComputable && onProgress(event.loaded / event.total);
    request.onload = () => (request.status >= 200 && request.status < 300 ? resolve() : reject(new Error(`storage refused it (${request.status})`)));
    request.onerror = () => reject(new Error("the connection was lost"));
    request.send(file);
  });

async function send(file: File, compress: boolean, onProgress: (part: number) => void) {
  const { upload_id, presigned_url, content_type } = await ask<{ upload_id?: string; presigned_url?: string; content_type?: string }>(
    `${API}/presign`,
    post({ filename: file.name, content_type: file.type || "image/jpeg", size: file.size, compress }),
  );
  if (!presigned_url) throw new Error("the server gave no address to upload to");
  await store(presigned_url, file, content_type || file.type || "image/jpeg", onProgress);
  await ask(`${API}/process`, post({ upload_id }));
}

/** The uploads, and everything that changes them. */
export function useUploads() {
  const client = useQueryClient();
  const refresh = () => client.invalidateQueries({ queryKey: KEY });
  const list = useQuery({
    queryKey: KEY,
    queryFn: async () => (await ask<{ uploads: MediaEngineUpload[] }>(`${API}/uploads`)).uploads.filter((upload) => !upload.is_expired),
    refetchInterval: ({ state }) => (state.data?.some(isRunning) ? 3000 : 60_000),
  });
  const [progress, setProgress] = useState<{ label: string; percent: number } | null>(null);

  /** One after the other. A file that fails doesn't stop the rest. */
  const upload = async (files: File[], compress: boolean) => {
    const failed: string[] = [];
    let done = 0;
    for (const [at, file] of files.entries()) {
      const show = (part: number) => setProgress({ label: files.length > 1 ? `Uploading ${at + 1} of ${files.length}` : `Uploading ${file.name}`, percent: Math.round(((at + part) / files.length) * 100) });
      show(0);
      try {
        const why = refused(file);
        if (why) throw new Error(why);
        await send(file, compress, show);
        done += 1;
      } catch (error) {
        failed.push(`${file.name}: ${(error as Error).message}`);
      }
      void refresh();
    }
    setProgress(null);
    return { done, failed };
  };

  const changed = async <T,>(work: Promise<T>) => {
    const answer = await work;
    await refresh();
    return answer;
  };
  return {
    list,
    progress,
    upload,
    remove: (id: string) => changed(ask(`${API}/uploads/${encodeURIComponent(id)}`, { method: "DELETE" })),
    removeFailed: () => changed(ask<{ deleted_count?: number }>(`${API}/clear-logs`, post({ target: "all_previous" }))),
  };
}

/** Saves the pictures as one ZIP file. */
export async function downloadAll(ids: string[]) {
  const response = await fetch(`${API}/download-zip`, post({ ids }));
  if (!response.ok) throw new Error((await response.json().catch(() => ({}))).error || "The ZIP file couldn't be made. Try again.");
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement("a");
  link.href = url;
  link.download = "travingat_assets.zip";
  link.click();
  URL.revokeObjectURL(url);
}
