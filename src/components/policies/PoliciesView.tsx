"use client";

import { dateOnly, DataTable, EmptyState, ErrorState, FilterTabs, LoadingState, NewTabLink, Page, PageHeader, ServerSwitch, StatusTag, type Column } from "@/components/ui";
import { useAddress } from "@/lib/use-address";
import { changeServer, serverName, useServer } from "@/lib/use-server";
import { changeLog, DOCUMENTS, versionNumbers, versionStatus, type LogEntry, type PolicyAnswer, type PolicyVersion } from "./policies";
import styles from "./policies.module.css";
import { NotReleased, usePolicies } from "./usePolicies";

type PolicyTab = (typeof DOCUMENTS)[number];

/** One document's versions, newest first. */
function Versions({ document: { id, name, answered }, changes }: { document: PolicyTab; changes: PolicyVersion[] }) {
  const numbers = versionNumbers(changes);
  const columns: Column<PolicyVersion>[] = [
    { key: "number", header: "Version", kind: "main", cell: (row) => numbers[changes.indexOf(row)] },
    { key: "date", header: "Date", cell: ({ version }) => dateOnly(version) },
    { key: "status", header: "Status", cell: (row) => <StatusTag status={versionStatus(changes, changes.indexOf(row))} /> },
    { key: "people", header: answered, cell: ({ people }) => people.toLocaleString("en-US") },
    {
      key: "text",
      header: "Text",
      cell: ({ version, text_url, text }) =>
        text_url && text !== "missing" ? (
          <span className={styles.text}>
            <NewTabLink label="View" href={text_url} />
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
  return <DataTable label={name} columns={columns} rows={changes} rowKey={({ version }) => version} empty="No versions" />;
}

/** What changed in every version of both, newest first. */
function ChangeLog({ answer }: { answer: PolicyAnswer }) {
  const columns: Column<LogEntry>[] = [
    { key: "version", header: "Version", kind: "main", cell: ({ name, number }) => `${name} ${number}` },
    { key: "date", header: "Date", cell: ({ version }) => dateOnly(version) },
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
  ];
  return <DataTable label="Change log" columns={columns} rows={changeLog(answer)} rowKey={({ name, version }) => `${name} ${version}`} empty="No changes" />;
}

/** One tab at a time: the Terms, the Privacy policy, or what changed in both. */
function Tabs({ answer }: { answer: PolicyAnswer }) {
  const { params, change } = useAddress();
  const tab = params.get("tab");
  const document = DOCUMENTS.find(({ id }) => id === tab) ?? DOCUMENTS[0];
  const tabs = [...DOCUMENTS.map(({ id, name }) => ({ id: id as string, label: name as string })), { id: "changes", label: "Change log" }];
  return (
    <div className={styles.section}>
      <FilterTabs label="Show" tabs={tabs} value={tab === "changes" ? tab : document.id} onChange={(next) => change({ tab: next })} />
      {tab === "changes" ? <ChangeLog answer={answer} /> : <Versions document={document} changes={answer[document.id].changes} />}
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
        <PageHeader title="Terms and privacy" description="Every version, its text, and what changed." actions={<ServerSwitch value={server} onChange={changeServer} />} />
        {data ? (
          <Tabs answer={data} />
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
