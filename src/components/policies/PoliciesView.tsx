"use client";

import { CircleAlert } from "lucide-react";
import Link from "next/link";
import { dateOnly, EmptyState, ErrorState, LoadingState, NewTabLink, Page, PageHeader, ServerSwitch, StatusTag } from "@/components/ui";
import { Tag, Text } from "@/design-system";
import { changeServer, serverName, useServer } from "@/lib/use-server";
import { DOCUMENTS, toSortOut, versionStatus, type PolicyAnswer, type PolicyDocument, type PolicyVersion } from "./policies";
import styles from "./policies.module.css";
import { NotReleased, usePolicies } from "./usePolicies";

function ToSortOut({ answer }: { answer: PolicyAnswer }) {
  const open = toSortOut(answer);
  return (
    <section aria-labelledby="to-sort-out" className={styles.section}>
      <Text as="h2" variant="h7">
        <span id="to-sort-out">To sort out</span>
      </Text>
      {open.length ? (
        <ul className={`${styles.box} ${styles.open}`}>
          {open.map(({ title, what }) => (
            <li key={title}>
              <CircleAlert size={18} aria-hidden />
              <div>
                <Text variant="text-sm" weight="medium">
                  {title}
                </Text>
                <Text variant="text-sm" color="color-white-400">
                  {what}
                </Text>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <Text variant="text-sm" color="color-white-400">
          Nothing. Both pages are public, every text is saved and members are asked to agree.
        </Text>
      )}
    </section>
  );
}

function Version({ document, index, answered }: { document: PolicyDocument; index: number; answered: string }) {
  const change: PolicyVersion = document.changes[index];
  const first = index === document.changes.length - 1;
  return (
    <li className={styles.box}>
      <div className={styles.top}>
        <Text as="h3" variant="text-md" weight="semibold">
          {dateOnly(change.version)}
        </Text>
        <StatusTag status={versionStatus(document.changes, index)} />
        {!first && <Tag label={change.important ? "Important change" : "Small change"} size="sm" />}
      </div>
      <ul className={styles.summary}>
        {change.summary.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      <div className={styles.foot}>
        <Text variant="text-sm" color="color-white-400">
          {`${change.people.toLocaleString("en-US")} ${change.people === 1 ? "person" : "people"} ${answered}`}
        </Text>
        {change.text_url && change.text !== "missing" ? (
          <NewTabLink label="Read the saved text" href={change.text_url} />
        ) : (
          <Text variant="text-sm" color="color-white-400">
            Text not saved
          </Text>
        )}
      </div>
    </li>
  );
}

/** Every version of the Terms and the Privacy policy, to read and check, and what still has to be done about them. */
export function PoliciesView() {
  const server = useServer();
  const { data, error, isError, isFetching, refetch } = usePolicies();
  return (
    <div className="ds">
      <Page>
        <PageHeader
          title="Terms and privacy"
          description="Every version of the Terms of service and the Privacy policy: what changed, the saved text, and how many people agreed."
          actions={<ServerSwitch value={server} onChange={changeServer} />}
        />
        {data ? (
          <div className={styles.page}>
            <ToSortOut answer={data} />
            {DOCUMENTS.map(({ id, name, answered }) => (
              <section key={id} aria-labelledby={id} className={styles.section}>
                <div className={styles.heading}>
                  <Text as="h2" variant="h7">
                    <span id={id}>{name}</span>
                  </Text>
                  <NewTabLink label="Open the live page" href={data[id].url} />
                </div>
                <ol className={styles.versions}>
                  {data[id].changes.map(({ version }, i) => (
                    <Version key={version} document={data[id]} index={i} answered={answered} />
                  ))}
                </ol>
              </section>
            ))}
            <Text variant="text-sm" color="color-white-400">
              To add a version, follow the steps in{" "}
              <Link href="/tech-docs/Explorer-Cards#versions-and-the-change-log" className={styles.link}>
                Versions and the change log
              </Link>
              .
            </Text>
          </div>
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
