"use client";

import { CopyLink, Log, Preview } from "@/components/media-engine/FileDetails";
import { saved } from "@/components/media-engine/engine";
import { dateTime, DetailLinks, DetailNote, DetailRow, DetailRows, DetailSection, fileStatus, NewTabLink, panelFooter, SidePanel, StatusTag } from "@/components/ui";
import { Button, TextLink } from "@/design-system";
import type { MediaEngineUpload } from "@/types/media";
import { addressOf, downloadOf, sizeOf } from "./AssetUploads";
import styles from "./uploads.module.css";

/** One upload: the picture, its address and its log. */
export function UploadDetails({ upload, onClose, onRemove }: { upload?: MediaEngineUpload; onClose: () => void; onRemove: (upload: MediaEngineUpload) => void }) {
  return (
    <SidePanel
      open={!!upload}
      onClose={onClose}
      title={upload?.filename ?? ""}
      footer={upload && panelFooter(null, <Button label="Remove from the list" variant="secondary" size="md" grow onPress={() => onRemove(upload)} />)}
    >
      {upload && <Body key={upload.id} upload={upload} />}
    </SidePanel>
  );
}

function Body({ upload }: { upload: MediaEngineUpload }) {
  const address = addressOf(upload);
  const smaller = upload.is_compressed && saved(upload.original_size, upload.optimized_size);
  return (
    <>
      {address && (
        <div className={styles.look}>
          <Preview url={address} alt={upload.filename} />
          <p className={styles.address}>{address}</p>
          <DetailLinks>
            <CopyLink url={address} label="Copy address" />
            <NewTabLink label="Open" href={address} />
            {upload.status === "READY" && <TextLink label="Download" href={downloadOf(upload)} />}
          </DetailLinks>
        </div>
      )}
      <DetailSection title="Upload">
        <DetailRows>
          <DetailRow label="Status">
            <StatusTag status={fileStatus(upload.status)} />
          </DetailRow>
          {(upload.status === "ERROR" || upload.error_message) && <DetailRow label="What went wrong">{upload.error_message}</DetailRow>}
          <DetailRow label="Saved as">{upload.is_compressed ? "AVIF, made smaller" : "Original, unchanged"}</DetailRow>
          <DetailRow label="Size">{[sizeOf(upload), smaller].filter(Boolean).join(", ")}</DetailRow>
          <DetailRow label="Stored in">{upload.bucket_name}</DetailRow>
          <DetailRow label="Added">{dateTime(upload.created_at)}</DetailRow>
          <DetailRow label="Finished" none="Not yet">
            {dateTime(upload.completed_at)}
          </DetailRow>
        </DetailRows>
      </DetailSection>
      <DetailSection title="Log">{upload.logs?.length ? <Log lines={upload.logs} label="Log of this upload" /> : <DetailNote>Nothing was written down.</DetailNote>}</DetailSection>
    </>
  );
}
