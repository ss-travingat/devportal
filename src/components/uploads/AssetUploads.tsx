"use client";

import { Copy, Download, ExternalLink, Eye, FolderDown, Trash2 } from "lucide-react";
import { useState } from "react";
import { saved, sizes } from "@/components/media-engine/engine";
import { AskFirst, FileName, Loaded, None, TwoLines } from "@/components/media-engine/parts";
import type { Question } from "@/components/media-engine/questions";
import { DataTable, dateTime, EmptyState, fileStatus, FilterTabs, Menu, Page, PageHeader, SearchField, ServerNotice, ServerSwitch, StatusTag, Switch, UploadArea, useToast, type Column } from "@/components/ui";
import { Button, Text, TextLink } from "@/design-system";
import { useAddress, useSearchText } from "@/lib/use-address";
import { changeServer, serverName, useServer } from "@/lib/use-server";
import type { MediaEngineUpload } from "@/types/media";
import { UploadDetails } from "./UploadDetails";
import { downloadAll, MAX_MB, useUploads } from "./useUploads";
import styles from "./uploads.module.css";

export const addressOf = (upload: MediaEngineUpload) => upload.asset_url || upload.optimized_url;
export const downloadOf = (upload: MediaEngineUpload) => `/api/media-engine/download?id=${encodeURIComponent(upload.id)}`;
export const sizeOf = (upload: MediaEngineUpload) => sizes(upload.original_size, upload.is_compressed ? upload.optimized_size : null);

export function AssetUploads() {
  const server = useServer();
  const { params, change } = useAddress();
  const toast = useToast();
  const { list, progress, upload, remove, removeFailed } = useUploads();
  const [compress, setCompress] = useState(false);
  const [problems, setProblems] = useState<string[]>([]);
  const [question, setQuestion] = useState<Question | null>(null);
  const [text, type] = useSearchText(params.get("q") ?? "", (q) => change({ q }));
  const on = serverName(server);
  const kind = params.get("kind") ?? "";
  const show = (one: MediaEngineUpload | null) => change({ upload: one?.id ?? "" });

  const add = async (files: File[]) => {
    setProblems([]);
    const { done, failed } = await upload(files, compress);
    setProblems(failed);
    if (done) toast({ kind: "success", title: done === 1 ? "The picture was uploaded" : `${done} pictures were uploaded` });
  };
  const copy = (one: MediaEngineUpload) =>
    navigator.clipboard.writeText(addressOf(one) ?? "").then(
      () => toast({ kind: "success", title: "Address copied" }),
      () => toast({ kind: "error", title: "The address couldn't be copied" }),
    );
  const askRemove = (one: MediaEngineUpload) => {
    show(null);
    setQuestion({
      title: `Remove ${one.filename} from the list?`,
      text: `Its entry and log are deleted from ${on}. ${addressOf(one) ? "The picture itself stays in storage, and its address keeps working. " : ""}This can't be undone.`,
      confirm: "Remove",
      busy: "Removing…",
      destructive: true,
      run: async () => {
        await remove(one.id);
        return `${one.filename} was removed from the list`;
      },
    });
  };
  const askRemoveFailed = () =>
    setQuestion({
      title: `Remove failed uploads on ${on}?`,
      text: "Deletes the entries and logs of every upload that failed or expired. This can't be undone.",
      confirm: "Remove",
      busy: "Removing…",
      destructive: true,
      run: async () => {
        const { deleted_count: count } = await removeFailed();
        return count === undefined ? "The failed uploads were removed" : `${count} ${count === 1 ? "entry" : "entries"} removed`;
      },
    });

  const columns: Column<MediaEngineUpload>[] = [
    { key: "file", header: "Picture", kind: "main", cell: (one) => <FileName url={addressOf(one)} name={one.filename} under={one.error_message} /> },
    { key: "status", header: "Status", cell: (one) => <StatusTag status={fileStatus(one.status)} /> },
    { key: "kind", header: "Saved as", extra: true, cell: (one) => (one.is_compressed ? "AVIF" : "Original") },
    { key: "size", header: "Size", cell: (one) => (sizeOf(one) ? <TwoLines under={one.is_compressed && saved(one.original_size, one.optimized_size)}>{sizeOf(one)}</TwoLines> : <None />) },
    { key: "added", header: "Added", cell: (one) => dateTime(one.created_at) },
    {
      key: "actions",
      header: "Actions",
      kind: "actions",
      cell: (one) => (
        <Menu
          label={`Actions for ${one.filename}`}
          items={[
            { label: "Details and log", icon: <Eye size={16} />, onSelect: () => show(one) },
            ...(addressOf(one)
              ? [
                  { label: "Copy address", icon: <Copy size={16} />, onSelect: () => copy(one) },
                  { label: "Open picture", icon: <ExternalLink size={16} />, href: addressOf(one)!, newTab: true },
                ]
              : []),
            ...(one.status === "READY" ? [{ label: "Download", icon: <Download size={16} />, href: downloadOf(one) }] : []),
            { label: "Remove from the list", icon: <Trash2 size={16} />, destructive: true, separated: true, onSelect: () => askRemove(one) },
          ]}
        />
      ),
    },
  ];

  return (
    <div className="ds">
      <Page>
        <PageHeader title="Asset uploads" description="Pictures for our sites and emails. Each one gets a public address that stays the same." actions={<ServerSwitch value={server} onChange={changeServer} />} />
        <div className={styles.top}>
          <ServerNotice server={server} />
          <Switch label="Make pictures smaller" hint="Saves them as AVIF, usually 80 to 95% smaller. When it's off, a picture is stored exactly as it is." checked={compress} onChange={setCompress} />
          <UploadArea label="Drop pictures here, or choose them" hint={`JPEG, PNG, WebP, AVIF, HEIC, TIFF, GIF or SVG, up to ${MAX_MB} MB each. Anyone with the address can see them.`} accept="image/*" multiple progress={progress} onFiles={add} />
          {problems.length > 0 && (
            <div role="alert" className={styles.problems}>
              <div>
                <Text variant="text-sm" weight="medium">
                  {problems.length === 1 ? "1 file wasn't uploaded" : `${problems.length} files weren't uploaded`}
                </Text>
                <ul>
                  {problems.map((problem) => (
                    <li key={problem}>{problem}</li>
                  ))}
                </ul>
              </div>
              <TextLink label="Close" tone="plain" underline="always" onPress={() => setProblems([])} />
            </div>
          )}
        </div>

        <section aria-label="Uploads" className={styles.list}>
          <Loaded query={list} what="the uploads">
            {(all) => {
              if (!all.length) return <EmptyState title="No uploads yet">Pictures you add above appear here with their address.</EmptyState>;
              const small = all.filter((one) => one.is_compressed);
              const q = (params.get("q") ?? "").trim().toLowerCase();
              const found = (kind === "avif" ? small : kind === "original" ? all.filter((one) => !one.is_compressed) : all).filter((one) => one.filename.toLowerCase().includes(q));
              const ready = all.filter((one) => one.status === "READY");
              return (
                <>
                  <SearchField label="Search uploads" placeholder="Search file names" value={text} onChange={type} />
                  <div className={styles.under}>
                    <FilterTabs
                      label="Saved as"
                      tabs={[
                        { id: "", label: "All", count: all.length },
                        { id: "original", label: "Original", count: all.length - small.length },
                        { id: "avif", label: "AVIF", count: small.length },
                      ]}
                      value={["original", "avif"].includes(kind) ? kind : ""}
                      onChange={(to) => change({ kind: to })}
                    />
                    <Menu
                      label="Upload actions"
                      items={[
                        {
                          label: `Download all ${ready.length} as a ZIP`,
                          icon: <FolderDown size={16} />,
                          disabled: !ready.length,
                          onSelect: () => {
                            toast({ title: "Making the ZIP file. It downloads by itself" });
                            downloadAll(ready.map((one) => one.id)).catch((error: Error) => toast({ kind: "error", title: error.message }));
                          },
                        },
                        { label: "Remove failed uploads", icon: <Trash2 size={16} />, destructive: true, separated: true, disabled: !all.some((one) => one.status === "ERROR"), onSelect: askRemoveFailed },
                      ]}
                    />
                  </div>
                  {found.length ? (
                    <DataTable label="Uploads" columns={columns} rows={found} rowKey={(one) => one.id} onOpen={show} empty="No uploads" />
                  ) : (
                    <EmptyState
                      title="No upload matches these filters"
                      action={
                        <Button
                          label="Clear filters"
                          size="sm"
                          variant="secondary"
                          onPress={() => {
                            type("");
                            change({ q: "", kind: "" });
                          }}
                        />
                      }
                    />
                  )}
                </>
              );
            }}
          </Loaded>
        </section>
      </Page>
      <UploadDetails upload={list.data?.find((one) => one.id === params.get("upload"))} onClose={() => show(null)} onRemove={askRemove} />
      <AskFirst question={question} onClose={() => setQuestion(null)} onDone={(title) => toast({ kind: "success", title })} />
    </div>
  );
}
