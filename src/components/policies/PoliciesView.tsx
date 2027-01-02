"use client";

import { Eye, Pencil } from "lucide-react";
import { useState } from "react";
import { dateOnly, DataTable, EmptyState, ErrorState, FilterTabs, LoadingState, Page, PageHeader, ServerSwitch, StatusTag, useToast, type Column } from "@/components/ui";
import { Button, IconButton } from "@/design-system";
import { useAddress } from "@/lib/use-address";
import { useAdminSession } from "@/lib/use-admin-session";
import { changeServer, useServer } from "@/lib/use-server";
import { changeLog, DOCUMENTS, policyRows, type Policies, type PolicyId, type PolicyRow } from "./policies";
import styles from "./policies.module.css";
import { PolicyEditor } from "./PolicyEditor";
import { PolicyReader } from "./PolicyReader";
import { PublishDialog } from "./PublishDialog";
import { NotThereYet, usePolicies } from "./usePolicies";

const LOG = "changes";

const date: Column<PolicyRow> = { key: "date", header: "Date", cell: ({ version }) => (version ? dateOnly(version) : "Not published") };

/** Every version of the Terms and the Privacy policy: to read, and to write and publish the next one. */
export function PoliciesView() {
  const server = useServer();
  const { policies, saveDraft, publish } = usePolicies();
  const canPublish = useAdminSession().data?.account?.is_super_admin ?? false;
  const { params, change } = useAddress();
  const toast = useToast();
  const [reading, setReading] = useState<Pick<PolicyRow, "id" | "version"> | null>(null);
  const [editing, setEditing] = useState<PolicyId | null>(null);
  const [publishing, setPublishing] = useState<PolicyRow | null>(null);

  const tab = params.get("tab");
  const document = DOCUMENTS.find(({ id }) => id === tab) ?? DOCUMENTS[0];
  const log = tab === LOG;
  const { data } = policies;
  const find = (from: Policies, { id, version }: Pick<PolicyRow, "id" | "version">) => policyRows(from, id).find((row) => row.version === version) ?? null;
  const edit = (id: PolicyId) => {
    setReading(null);
    setEditing(id);
  };

  const view: Column<PolicyRow> = {
    key: "view",
    header: "View",
    kind: "actions",
    cell: (row) => <IconButton label={`View ${row.name} ${row.number}`} size="sm" variant="ghost" icon={<Eye size={20} />} onPress={() => setReading(row)} />,
  };
  const versions: Column<PolicyRow>[] = [
    { key: "number", header: "Version", kind: "main", cell: ({ number }) => number },
    date,
    { key: "status", header: "Status", cell: ({ status }) => <StatusTag status={status} /> },
    { key: "people", header: document.answered, cell: ({ version, people }) => (version ? people.toLocaleString("en-US") : "") },
    view,
  ];
  const changes: Column<PolicyRow>[] = [
    { key: "version", header: "Version", kind: "main", cell: ({ name, number }) => `${name} ${number}` },
    date,
    { key: "kind", header: "Change", cell: ({ kind }) => kind },
    {
      key: "what",
      header: "What changed",
      cell: ({ summary }) => (
        <ul className={styles.summary}>
          {summary.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      ),
    },
    view,
  ];

  const list = () => {
    if (data)
      return (
        <DataTable
          label={log ? "Change log" : document.name}
          columns={log ? changes : versions}
          rows={log ? changeLog(data) : policyRows(data, document.id)}
          rowKey={({ id, version }) => `${id} ${version}`}
          onOpen={setReading}
          empty="No versions"
        />
      );
    if (policies.isPending) return <LoadingState label="Loading the versions" />;
    if (policies.error instanceof NotThereYet)
      return (
        <EmptyState title={`Not on ${server === "dev" ? "the dev server" : "production"} yet`} action={server === "prod" && <Button label="Open Dev" size="sm" variant="secondary" onPress={() => changeServer("dev")} />}>
          The versions show here after the next backend release.
        </EmptyState>
      );
    return <ErrorState title="The versions couldn't be loaded" onRetry={() => policies.refetch()} retrying={policies.isFetching} />;
  };

  return (
    <div className="ds">
      <Page>
        <PageHeader
          title="Terms and privacy"
          description="Every version, its text, and what changed."
          actions={
            <>
              <ServerSwitch value={server} onChange={changeServer} />
              {data && !log && <Button label={`Update ${document.name}`} size="sm" iconStart={<Pencil size={16} />} onPress={() => edit(document.id)} />}
            </>
          }
        />
        <div className={styles.section}>
          <FilterTabs
            label="Show"
            tabs={[...DOCUMENTS.map(({ id, name }) => ({ id: id as string, label: name as string })), { id: LOG, label: "Change log" }]}
            value={log ? LOG : document.id}
            onChange={(next) => change({ tab: next })}
          />
          {list()}
        </div>
      </Page>
      <PolicyReader row={data && reading ? find(data, reading) : null} canPublish={canPublish} onEdit={({ id }) => edit(id)} onPublish={setPublishing} onClose={() => setReading(null)} />
      {data && editing && (
        <PolicyEditor
          id={editing}
          newest={data[editing].versions[0]}
          onClose={() => setEditing(null)}
          onSave={async (changes) => {
            const newest = data[editing].versions[0];
            await saveDraft(editing, changes, newest && !newest.version ? newest.updated_at : null);
            setEditing(null);
            // To check how it looks. It covers the window, so a toast wouldn't be seen: it says "Draft" itself.
            setReading({ id: editing, version: null });
          }}
        />
      )}
      {publishing && (
        <PublishDialog
          row={publishing}
          dev={server === "dev"}
          onClose={() => setPublishing(null)}
          onPublish={async (startsOn) => {
            await publish(publishing.id, startsOn, publishing.updated_at);
            setReading(null);
            toast({ title: `${publishing.name} ${publishing.number} is published` });
          }}
        />
      )}
    </div>
  );
}
