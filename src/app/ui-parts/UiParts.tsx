"use client";

import { Eye, RefreshCw, Trash2 } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Button, Text } from "@/design-system";
import {
  Checkbox,
  ConfirmDialog,
  DataTable,
  dateTime,
  DetailRow,
  DetailRows,
  DetailSection,
  EmptyState,
  ErrorState,
  fileStatus,
  FilterTabs,
  LoadingState,
  Menu,
  OtpInput,
  Page,
  PageHeader,
  Pagination,
  SearchField,
  Select,
  ServerNotice,
  ServerSwitch,
  serviceStatus,
  SidePanel,
  StatusTag,
  Switch,
  TextArea,
  TextField,
  ToastProvider,
  Totals,
  UploadArea,
  useToast,
} from "@/components/ui";
import { Contents, DiagramFrame, docHeadings, DocText } from "@/components/ui/doc";
import type { MediaEnv } from "@/lib/media-env";

const FILES = [
  { id: 1, name: "kyoto-temple-morning.jpg", status: "SUCCESS", added: "2027-01-01T04:10:00Z" },
  { id: 2, name: "a_very_long_file_name_from_a_phone_that_has_to_wrap_somewhere_2026_12_31.HEIC", status: "FAILURE", added: "2026-12-31T18:45:00Z" },
  { id: 3, name: "ladakh-road.png", status: "PROCESSING", added: "2026-12-30T09:00:00Z" },
  { id: 4, name: "reel-final.mp4", status: "PENDING", added: "2026-12-29T21:30:00Z" },
];
const FILE_STATUSES = ["PENDING", "PROCESSING", "RETRYING", "SUCCESS", "FAILURE", "EXPIRED"];
const SERVICE_STATUSES = ["Active", "Trial", "Pending Review", "Paused", "Cancelled"];

const DOC = `## Restart a worker

The media worker runs in **Docker** on the media server. See the [Runbook](/tech-docs/Runbook) or [the queue](#check-the-queue).

\`\`\`bash
# Restart it and follow what it says
docker compose -f docker-compose.media.yml restart worker && docker compose -f docker-compose.media.yml logs -f --tail=100 worker
\`\`\`

### Check the queue

1. Open \`/media-engine\` and look at **Failed**.
2. Press *Retry all* once.
   - It takes about a minute.

> Never empty the recycle bin to fix a stuck job.

| Status | What it means | What to do |
| --- | --- | --- |
| Waiting | It is in line | Nothing |
| Failed | The original file could not be read from storage | Try again once, then look at the logs |

\`\`\`mermaid
graph LR
\`\`\`
`;

const DIAGRAM = (
  <svg viewBox="0 0 520 120" width="520" height="120" fill="none" stroke="var(--color-white-400)">
    {["Upload", "Queue", "Worker"].map((name, i) => (
      <g key={name}>
        <rect x={10 + i * 180} y="35" width="130" height="50" rx="8" fill="var(--color-black-600)" />
        <text x={75 + i * 180} y="65" textAnchor="middle" fill="var(--color-white-50)" stroke="none">
          {name}
        </text>
        {i < 2 && <path d={`M${140 + i * 180} 60h46m-7 -5l7 5l-7 5`} />}
      </g>
    ))}
  </svg>
);

const wait = () => new Promise((done) => setTimeout(done, 800));

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mb-12 flex flex-col gap-4">
      <Text variant="h7" as="h2">
        {title}
      </Text>
      {children}
    </section>
  );
}

function Parts() {
  const toast = useToast();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [checked, setChecked] = useState(true);
  const [on, setOn] = useState(true);
  const [file, setFile] = useState<(typeof FILES)[number] | null>(null);
  const [tab, setTab] = useState<"all" | "failed">("all");
  const [server, setServer] = useState<MediaEnv>("prod");
  const [sent, setSent] = useState<number | null>(null);
  const [code, setCode] = useState<string[]>(Array(6).fill(""));
  const [confirm, setConfirm] = useState<"delete" | "fails" | null>(null);
  const rows = FILES.filter((f) => f.name.toLowerCase().includes(search.toLowerCase()) && (tab === "all" || f.status === "FAILURE"));

  const send = async (files: File[]) => {
    for (const percent of [10, 45, 80]) {
      setSent(percent);
      await wait();
    }
    setSent(null);
    toast({ title: files.length === 1 ? `${files[0].name} uploaded` : `${files.length} files uploaded` });
  };

  return (
    <Page>
      <PageHeader
        title="Devportal parts"
        description="Every part the rebuilt screens use. Only shown on your own computer."
        actions={<Button label="Main action" size="md" onPress={() => toast({ title: "Saved" })} />}
      />

      <Section title="Server">
        <div>
          <ServerSwitch value={server} onChange={setServer} />
        </div>
        <ServerNotice server={server} />
      </Section>

      <Section title="Totals">
        <Totals
          items={[
            { label: "Files", value: 17191 },
            { label: "Waiting", value: undefined },
            { label: "Failed", value: null },
          ]}
        />
      </Section>

      <Section title="List">
        <FilterTabs
          label="Files"
          tabs={[
            { id: "all", label: "All", count: 4 },
            { id: "failed", label: "Failed", count: 1 },
          ]}
          value={tab}
          onChange={setTab}
        />
        <SearchField label="Search files" placeholder="Search by file name" value={search} onChange={setSearch} />
        <div>
          <DataTable
            label="Files"
            rows={rows}
            rowKey={(f) => f.id}
            onOpen={setFile}
            empty="No file matches that search."
            columns={[
              { key: "name", header: "File", kind: "main", cell: (f) => f.name },
              { key: "status", header: "Status", cell: (f) => <StatusTag status={fileStatus(f.status)} /> },
              { key: "added", header: "Added", cell: (f) => dateTime(f.added) },
              {
                key: "actions",
                header: "Actions",
                kind: "actions",
                cell: (f) => (
                  <Menu
                    label={`Actions for ${f.name}`}
                    items={[
                      { label: "View details", icon: <Eye size={16} />, onSelect: () => setFile(f) },
                      { label: "Process again", icon: <RefreshCw size={16} />, disabled: true },
                      {
                        label: "Delete",
                        icon: <Trash2 size={16} />,
                        destructive: true,
                        separated: true,
                        onSelect: () => setConfirm("delete"),
                      },
                    ]}
                  />
                ),
              },
            ]}
          />
          <Pagination page={page} pageSize={25} total={240} onChange={setPage} />
        </div>
      </Section>

      <Section title="Statuses">
        <div className="flex flex-wrap gap-2">
          {FILE_STATUSES.map((status) => (
            <StatusTag key={status} status={fileStatus(status)} />
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          {SERVICE_STATUSES.map((status) => (
            <StatusTag key={status} status={serviceStatus(status)} />
          ))}
        </div>
      </Section>

      <Section title="Upload">
        <UploadArea
          label="Drop photos here, or choose them"
          hint="JPEG, PNG, WebP, AVIF, TIFF or HEIC."
          accept="image/*"
          multiple
          progress={sent === null ? null : { label: `Uploading, ${sent}%`, percent: sent }}
          onFiles={send}
        />
      </Section>

      <Section title="Document">
        <div className="grid gap-8 md:grid-cols-[minmax(0,1fr)_14rem]">
          <DocText
            diagram={() => (
              <DiagramFrame label="How a photo is processed" onCopy={async () => "Copied"}>
                {DIAGRAM}
              </DiagramFrame>
            )}
          >
            {DOC}
          </DocText>
          <Contents headings={docHeadings(DOC)} />
        </div>
      </Section>

      <Section title="Fields">
        <div className="grid gap-5 md:grid-cols-2">
          <TextField label="Service" placeholder="Cloudflare" hint="The company you pay." />
          <TextField label="Amount" defaultValue="25,00" error="Use a number, such as 25.00." />
          <Select
            label="Paid"
            options={[
              { value: "monthly", label: "Every month" },
              { value: "yearly", label: "Every year" },
            ]}
          />
          <TextField label="Currency" defaultValue="USD" disabled />
          <TextArea label="What it is for" optional placeholder="CDN, storage and access" />
          <div className="flex flex-col gap-5">
            <Checkbox label="Renews by itself" checked={checked} onChange={setChecked} />
            <Switch label="Make files smaller" hint="Turn it off to keep the original." checked={on} onChange={setOn} />
          </div>
        </div>
        <div className="max-w-sm">
          <OtpInput value={code} onChange={setCode} />
        </div>
      </Section>

      <Section title="Dialogs and messages">
        <div className="flex flex-wrap gap-3">
          <Button label="Delete" size="md" variant="secondary" onPress={() => setConfirm("delete")} />
          <Button label="One that fails" size="md" variant="secondary" onPress={() => setConfirm("fails")} />
          <Button
            label="Error message"
            size="md"
            variant="secondary"
            onPress={() => toast({ kind: "error", title: "Couldn't start the job", message: "Try again in a minute." })}
          />
        </div>
      </Section>

      <Section title="Loading, empty and error">
        <LoadingState label="Loading files…" />
        <EmptyState title="No failed jobs">New ones show up here as soon as a file can&apos;t be processed.</EmptyState>
        <ErrorState title="Couldn't load the files" onRetry={() => toast({ title: "Tried again" })} />
      </Section>

      <SidePanel
        open={!!file}
        onClose={() => setFile(null)}
        title={file?.name ?? ""}
        description={file ? `Added ${dateTime(file.added)}` : undefined}
        footer={<Button label="Move to recycle bin" size="md" variant="secondary" fullWidth onPress={() => setConfirm("delete")} />}
      >
        <DetailSection title="File">
          <DetailRows>
            <DetailRow label="Size">4.2 MB</DetailRow>
            <DetailRow label="Owner">{null}</DetailRow>
          </DetailRows>
        </DetailSection>
      </SidePanel>

      <ConfirmDialog
        open={confirm === "delete"}
        onClose={() => setConfirm(null)}
        title="Delete this file for good?"
        confirmLabel="Delete file"
        busyLabel="Deleting…"
        destructive
        onConfirm={async () => {
          await wait();
          toast({ title: "File deleted" });
        }}
      >
        The original and its smaller copies are removed from production. This can&apos;t be undone.
      </ConfirmDialog>
      <ConfirmDialog
        open={confirm === "fails"}
        onClose={() => setConfirm(null)}
        title="Process this file again?"
        confirmLabel="Process again"
        busyLabel="Starting…"
        onConfirm={async () => {
          await wait();
          throw new Error("The job couldn't be started. Try again in a minute.");
        }}
      >
        It goes to the end of the queue.
      </ConfirmDialog>
    </Page>
  );
}

export function UiParts() {
  return (
    <div className="ds min-h-screen">
      <ToastProvider>
        <Parts />
      </ToastProvider>
    </div>
  );
}
