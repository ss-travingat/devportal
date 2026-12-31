"use client";

import { useState, type FormEvent } from "react";
import { Checkbox, UploadArea, useIsPhone } from "@/components/ui";
import dialogs from "@/components/ui/dialogs.module.css";
import { Button, Dialog, Spinner, Text } from "@/design-system";
import type { MediaEnv } from "@/lib/media-env";
import { fileSize } from "@/lib/media-utils";
import { serverName } from "@/lib/use-server";
import { ask, post } from "./engine";

const API = "/api/media-engine/test-upload";

/** Straight to storage and then into the queue: Vercel refuses a request over 4.5 MB. */
async function upload(file: File, thumbnails: number[]) {
  const contentType = file.type || "application/octet-stream";
  const { uploadUrl, key } = await ask<{ uploadUrl?: string; key?: string }>(API, post({ step: "presign", contentType, size: file.size }));
  if (!uploadUrl) throw new Error("The server gave no address to upload to. Try again.");
  const stored = await fetch(uploadUrl, { method: "PUT", headers: { "Content-Type": contentType }, body: file });
  if (!stored.ok) throw new Error(`The file couldn't be stored (${stored.status}). Try again.`);
  await ask(API, post({ step: "process", key, mediaType: contentType.startsWith("video/") ? "VIDEO" : "IMAGE", thumbnails }));
}

/** Sends one file through the whole Media engine, to see that it works. */
export function TestUpload({ open, server, onClose, onAdded }: { open: boolean; server: MediaEnv; onClose: () => void; onAdded: () => void }) {
  const phone = useIsPhone();
  const [file, setFile] = useState<File | null>(null);
  const [grid, setGrid] = useState(true);
  const [blurred, setBlurred] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const close = () => {
    if (busy) return;
    setFile(null);
    setError("");
    onClose();
  };
  const choose = ([next]: File[]) => {
    const allowed = /^(image|video)\//.test(next.type) || /\.(heic|heif|avif|mov)$/i.test(next.name);
    setFile(allowed ? next : null);
    setError(allowed ? "" : `${next.name} is not a photo or a video.`);
  };
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (!file) return setError("Choose a photo or a video first.");
    setBusy(true);
    setError("");
    try {
      await upload(file, [...(grid ? [720] : []), ...(blurred ? [144] : [])]);
      setFile(null);
      onAdded();
      onClose();
    } catch (cause) {
      setError((cause as Error).message);
    }
    setBusy(false);
  };
  const size = phone ? { fullWidth: true } : { grow: true };
  const buttons = [
    <Button key="cancel" label="Cancel" variant="secondary" size="md" {...size} disabled={busy} onPress={close} />,
    <Button key="send" type="submit" label={busy ? "Uploading…" : "Upload"} size="md" {...size} disabled={busy} iconStart={busy ? <Spinner size={16} /> : undefined} />,
  ];
  return (
    <Dialog open={open} onClose={close} title="Test upload" layout={phone ? "phone" : "desktop"} width={480} closeButton={false}>
      <form onSubmit={submit} className={dialogs.content}>
        <Text variant="text-sm" color="color-white-300">
          {`Sends one file through the whole Media engine on ${serverName(server)}. It stays in the library until you delete it.`}
        </Text>
        <UploadArea label={file ? file.name : "Drop a photo or video here, or choose one"} hint={file ? `${fileSize(file.size)}. Press to choose another` : "JPEG, PNG, WebP, AVIF, HEIC, MP4 or MOV"} accept="image/*,video/*" onFiles={choose} />
        <Checkbox label="Make the 720 thumbnail" hint="Used in photo grids" checked={grid} disabled={busy} onChange={setGrid} />
        <Checkbox label="Make the 144 thumbnail" hint="The blurred picture shown while a photo loads" checked={blurred} disabled={busy} onChange={setBlurred} />
        {error && (
          <div role="alert">
            <Text variant="text-sm" color="color-danger-300">
              {error}
            </Text>
          </div>
        )}
        <div className={dialogs.actions}>{phone ? buttons.reverse() : buttons}</div>
      </form>
    </Dialog>
  );
}
