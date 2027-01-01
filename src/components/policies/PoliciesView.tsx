"use client";

import { dateOnly, DataTable, EmptyState, ErrorState, FilterTabs, LoadingState, NewTabLink, Page, PageHeader, ServerSwitch, StatusTag, type Column } from "@/components/ui";
import { useAddress } from "@/lib/use-address";
import { changeServer, serverName, useServer } from "@/lib/use-server";
import { DOCUMENTS, versionStatus, type PolicyAnswer, type PolicyVersion } from "./policies";
import styles from "./policies.module.css";
import { NotReleased, usePolicies } from "./usePolicies";

/** One document at a time: its versions, newest first. */
function Versions({ answer }: { answer: PolicyAnswer }) {
  const { params, change } = useAddress();
  const { id, name, answered } = DOCUMENTS.find((document) => document.id === params.get("tab")) ?? DOCUMENTS[0];
  const { url, changes } = answer[id];
  const columns: Column<PolicyVersion>[] = [
    { key: "version", header: "Version", kind: "main", cell: ({ version }) => dateOnly(version) },
    { key: "status", header: "Status", cell: (row) => <StatusTag status={versionStatus(changes, changes.indexOf(row))} /> },
    {
      key: "what",
      header: "What changed",
      cell: (row) => (row === changes.at(-1) ? "First version" : `${row.important ? "Important: " : ""}${row.summary.join(" ")}`),
    },
    { key: "people", header: answered, cell: ({ people }) => people.toLocaleString("en-US") },
    {
      key: "text",
      header: "Saved text",
      cell: ({ version, text_url, text }) =>
        text_url && text !== "missing" ? (
          <span className={styles.text}>
            <NewTabLink label="Read" href={text_url} />
            {text === "ok" && (
              <a href={`/api/policies/download?document=${id}&version=${version}`} download className={styles.link}>
                Download PDF
              </a>
            )}
          </span>
        ) : (
          "Not saved"
        ),
    },
  ];
  return (
    <div className={styles.section}>
      <div className={styles.bar}>
        <FilterTabs label="Document" tabs={DOCUMENTS.map((document) => ({ id: document.id, label: document.name }))} value={id} onChange={(tab) => change({ tab })} />
        <NewTabLink label="Live page" href={url} />
      </div>
      <DataTable label={name} columns={columns} rows={changes} rowKey={({ version }) => version} empty="No versions" />
    </div>
  );
}

/** Every version of the Terms and the Privacy policy, to read and check. */
export function PoliciesView() {
  const server = useServer();
  const { data, error, isError, isFetching, refetch } = usePolicies();
  return (
    <div className="ds">
      <Page>
        <PageHeader title="Terms and privacy" description="Every version, and how many people agreed to it." actions={<ServerSwitch value={server} onChange={changeServer} />} />
        {data ? (
          <Versions answer={data} />
        ) : error instanceof NotReleased ? (
          <EmptyState title="Not available yet">{`The versions show here after the next backend release on ${serverName(server)}.`}</EmptyState>
        ) : isError ? (
          <ErrorState title="The versions couldn't be loaded" onRetry={() => refetch()} retrying={isFetching} />
        ) : (
          <LoadingState label="Loading the versions" />
        )}
      </Page>
    </div>
  );
}
