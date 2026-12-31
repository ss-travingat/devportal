"use client";

import { ChevronRight, CircleAlert, CreditCard, History, type LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { useMediaEnv } from "@/components/media-engine/MediaEnvToggle";
import { Page, PageHeader, ServerNotice, Totals } from "@/components/ui";
import { Button, Spinner, Text } from "@/design-system";
import { inDays, money } from "@/lib/renewals";
import styles from "./home.module.css";
import { RENEWS_WITHIN, useHome } from "./useHome";

export interface LatestRelease {
  href: string;
  version: string;
  released: string;
  summary: string;
}

export function HomeView({ release }: { release?: LatestRelease }) {
  const { failedJobs, renewals, totals, retry, retrying } = useHome();
  const server = useMediaEnv();

  return (
    <div className="ds">
      <Page>
        <PageHeader
          title="Home"
          actions={retry && <Button label="Try again" size="sm" variant="secondary" onPress={retry} disabled={retrying} />}
        />
        <div className={styles.sections}>
          {server === "dev" && (
            <ServerNotice server="dev">The numbers for files, jobs and uploads come from dev. Services are the real ones.</ServerNotice>
          )}
          <Section id="attention" title="Needs attention">
            <Row
              href="/media-engine"
              icon={CircleAlert}
              title="Failed jobs"
              what="Photos and videos that couldn't be processed"
              value={failedJobs && `${failedJobs.toLocaleString("en-US")} failed`}
              none={failedJobs === 0 ? "None" : undefined}
              loading={failedJobs === undefined}
            />
            {renewals?.map(({ id, vendor, amount, currency, date, daysLeft, renews }) => (
              <Row
                key={id}
                href="/service-payments"
                icon={CreditCard}
                title={vendor}
                what={`${renews ? "Renews" : "Ends"} ${inDays(daysLeft)}, on ${day(date)}`}
                value={money(amount, currency)}
              />
            ))}
            {!renewals?.length && (
              <Row
                href="/service-payments"
                icon={CreditCard}
                title="Renewals"
                what={`Paid services that renew or end in the next ${RENEWS_WITHIN} days`}
                none={renewals ? "None" : undefined}
                loading={renewals === undefined}
              />
            )}
          </Section>

          <section aria-labelledby="totals" className={styles.section}>
            <Heading id="totals">Totals</Heading>
            <Totals items={totals} />
          </section>

          {release && (
            <Section id="release" title="Latest release">
              <Row href={release.href} icon={History} title={release.version} what={release.summary} value={release.released} quiet />
            </Section>
          )}
        </div>
      </Page>
    </div>
  );
}

/** "11 Jan 2027" */
const day = (date: string) => {
  const [d, m, y] = new Date(date).toUTCString().split(" ").slice(1);
  return `${Number(d)} ${m} ${y}`;
};

const Heading = ({ id, children }: { id: string; children: string }) => (
  <Text as="h2" variant="h7">
    <span id={id}>{children}</span>
  </Text>
);

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className={styles.section}>
      <Heading id={id}>{title}</Heading>
      <ul className={styles.list}>{children}</ul>
    </section>
  );
}

function Row({
  href,
  icon: Icon,
  title,
  what,
  value,
  none = "Couldn't load",
  loading = false,
  quiet = false,
}: {
  href: string;
  icon: LucideIcon;
  title: string;
  what: string;
  /** What it says at the end. */
  value?: string | number | null;
  /** Said instead when there is no value. */
  none?: string;
  loading?: boolean;
  /** The value is a detail, not the point of the row. */
  quiet?: boolean;
}) {
  return (
    <li>
      <Link href={href} className={styles.row}>
        <Icon size={20} className={styles.icon} aria-hidden />
        <span className={styles.words}>
          <Text as="span" variant="text-md" weight="medium">
            {title}
          </Text>
          <Text as="span" variant="text-sm" color="color-white-400">
            {what}
          </Text>
          {value && quiet && (
            <Text as="span" variant="text-sm" color="color-white-400">
              {value}
            </Text>
          )}
        </span>
        {loading ? (
          <Spinner size={16} color="color-white-400" label={`Loading ${title}`} />
        ) : quiet ? null : value ? (
          <Text as="span" variant="text-md" weight="semibold">
            {value}
          </Text>
        ) : (
          <Text as="span" variant="text-sm" color="color-white-400">
            {none}
          </Text>
        )}
        <ChevronRight size={18} className={styles.icon} aria-hidden />
      </Link>
    </li>
  );
}
