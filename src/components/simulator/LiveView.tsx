"use client";

import { Calculator, RefreshCw } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import { dateOnly, dateTime, EmptyState, ErrorState, FilterTabs, LoadingState, Page, PageHeader, StatusTag, Totals } from "@/components/ui";
import { useServices } from "@/components/services/useServices";
import { Button, Text } from "@/design-system";
import { estimatedMonthlyUSD, paidActiveSubscriptions } from "@/lib/spend";
import type { Subscription } from "@/types/subscription";
import { cash, gigabytes, whole } from "./format";
import type { Values } from "./inputs";
import { NotReleased, perUser, photoKB, today, useUsage, type Usage } from "./usage";
import styles from "./simulator.module.css";

const MISSING: [string, string][] = [
  ["What we earn", "Nobody can pay us yet. This starts when payments are built."],
  ["Subscribers", "There are no paid plans yet."],
  ["Videos played", "We don't count them yet."],
  ["Profile visits", "We don't count them yet."],
];

/** Today's real numbers. Nothing here is an estimate, and what we can't know says so. */
export function LiveView({ tabs, onSimulate }: { tabs: ReactNode; onSimulate: (values: Partial<Values>) => void }) {
  const usage = useUsage();
  const { services, rate } = useServices();
  const params = useSearchParams();
  const rupees = params.get("currency") === "INR";
  const rupeeRate = rupees ? rate.data : undefined;
  const show = (usd: number) => cash(usd * (rupeeRate ?? 1), rupeeRate ? "INR" : "USD");

  // A service paid in rupees needs the exchange rate, so wait for it.
  const spend = services.data && !rate.isPending ? estimatedMonthlyUSD(services.data, rate.data ?? null) : services.isError ? null : undefined;
  const count = (read: (one: Usage) => number) => (usage.data ? read(usage.data) : usage.isError ? null : undefined);
  const refreshing = usage.isFetching || services.isFetching;

  const setRupees = (on: boolean) => {
    const next = new URLSearchParams(params);
    if (on) next.set("currency", "INR");
    else next.delete("currency");
    window.history.replaceState(null, "", `?${next}`);
  };

  return (
    <div className="ds">
      <Page>
        <PageHeader
          title="Revenue and costs"
          description="What Travingat has and spends today. These are real numbers from the live site."
          actions={
            <>
              <Button
                label="Refresh"
                size="sm"
                variant="secondary"
                iconStart={<RefreshCw size={16} />}
                disabled={refreshing}
                onPress={() => {
                  usage.refetch();
                  services.refetch();
                }}
              />
              <Button label="Try changes in the simulator" size="sm" iconStart={<Calculator size={16} />} disabled={!usage.data} onPress={() => usage.data && onSimulate(today(usage.data))} />
            </>
          }
        />
        <div className={styles.tabs}>{tabs}</div>
        <section aria-label="Today">
          <Totals
            items={[
              { label: "Users", value: count((one) => one.users.total) },
              { label: "Photos", value: count((one) => one.photos.total) },
              { label: "We spend each month", value: typeof spend === "number" ? show(spend) : spend },
            ]}
          />
        </section>
        <div className={styles.under}>
          <Text variant="text-sm" color="color-white-400">
            {`${usage.data ? `Counted on ${dateTime(usage.data.countedAt)}.` : ""}${rupees && rate.isError ? " The exchange rate couldn't be loaded, so amounts are in dollars." : rupeeRate ? ` $1 is ₹${rupeeRate.toFixed(2)}.` : ""}`}
          </Text>
          <FilterTabs
            label="Currency"
            tabs={[
              { id: "USD", label: "USD" },
              { id: "INR", label: "INR" },
            ]}
            value={rupees ? "INR" : "USD"}
            onChange={(to) => setRupees(to === "INR")}
          />
        </div>
        <div className={styles.stack}>
          {usage.data ? (
            <>
              <div className={styles.pair}>
                <People usage={usage.data} />
                <Files usage={usage.data} />
              </div>
              <Room usage={usage.data} />
            </>
          ) : usage.error instanceof NotReleased ? (
            <EmptyState title="Users and photos aren't available yet">The live site can count them after the next backend release. What we spend is already shown below.</EmptyState>
          ) : usage.isError ? (
            <ErrorState title="Users and photos couldn't be loaded" onRetry={() => usage.refetch()} retrying={usage.isFetching} />
          ) : (
            <LoadingState label="Counting users and photos" />
          )}
          <div className={styles.pair}>
            {services.data ? (
              <Spending services={services.data} total={spend} rate={rate.data ?? null} show={show} />
            ) : services.isError ? (
              <ErrorState title="What we pay couldn't be loaded" onRetry={() => services.refetch()} retrying={services.isFetching} />
            ) : (
              <LoadingState label="Loading what we pay" />
            )}
            <Panel title="Not available yet" note="We can't measure these today, so they aren't guessed here.">
              <Lines lines={MISSING.map(([label, why]) => [label, "", why])} />
            </Panel>
          </div>
        </div>
      </Page>
    </div>
  );
}

function Panel({ title, note, children }: { title: string; note: string; children: ReactNode }) {
  return (
    <section aria-label={title} className={styles.panel}>
      <div>
        <Text as="h2" variant="h7">
          {title}
        </Text>
        <Text variant="text-sm" color="color-white-400">
          {note}
        </Text>
      </div>
      {children}
    </section>
  );
}

const Lines = ({ lines }: { lines: [label: string, value: string, note?: string][] }) => (
  <dl className={styles.lines}>
    {lines.map(([label, value, note]) => (
      <div key={label}>
        <dt>{label}</dt>
        <dd>{value || <span className="sr-only">Not available yet</span>}</dd>
        {note && <dd className={styles.note}>{note}</dd>}
      </div>
    ))}
  </dl>
);

function People({ usage: { users, newDays, activeDays } }: { usage: Usage }) {
  return (
    <Panel title="Users" note="Everyone with an account. Our sample profiles aren't counted.">
      <Lines
        lines={[
          ["Users", whole(users.total)],
          ["New users", whole(users.new), `In the last ${newDays} days`],
          ["Users who visited", whole(users.active), `In the last ${activeDays} days, without people who signed out`],
        ]}
      />
    </Panel>
  );
}

const size = (bytes: number) => (bytes < 1e9 ? `${whole(bytes / 1e6)} MB` : gigabytes(bytes / 1e9));

function Files({ usage }: { usage: Usage }) {
  const { photos, videos, storedBytes, newDays } = usage;
  const one = photoKB(usage);
  const average = perUser(usage);
  return (
    <Panel title="Photos and videos" note="Everything on the site, also in our sample profiles.">
      <Lines
        lines={[
          ["Photos", whole(photos.total), one === null ? undefined : `${whole(one)} KB each on average, after we make them smaller`],
          ["New photos", whole(photos.new), `In the last ${newDays} days`],
          ["Photos of one user", average.toLocaleString("en-US", { maximumFractionDigits: average < 10 ? 1 : 0 }), "On average, without sample profiles"],
          ["Videos", whole(videos.total)],
          ["Space they take", size(storedBytes.photos + storedBytes.videos + storedBytes.deleted), storedBytes.deleted ? `${size(storedBytes.deleted)} of it is in the recycle bin` : undefined],
        ]}
      />
    </Panel>
  );
}

/** How much of each limit is used, in the same words as "When do we need to upgrade?". */
function Room({ usage: { photoChecks, emails } }: { usage: Usage }) {
  const limits = [
    { title: "Emails", used: emails.today, limit: emails.limit, on: true, words: "sent today", reset: "A new day starts at 5:30 AM IST. When it's full, sign-in codes stop too." },
    { title: "Checking photos for nudity", used: photoChecks.thisMonth, limit: photoChecks.limit, on: photoChecks.on, words: "checked this month", reset: "When it's full, new photos go online unchecked." },
  ];
  return (
    <Panel title="How close are we to our limits?" note="What we've used, and what we can use.">
      <ul className={styles.upgrades}>
        {limits.map(({ title, used, limit, on, words, reset }) => {
          const share = (used ?? 0) / Math.max(1, limit);
          const status = !on
            ? { label: "Switched off", tone: "neutral" as const }
            : used === null
              ? { label: "Couldn't load", tone: "waiting" as const }
              : share >= 1
                ? { label: "Full", tone: "problem" as const }
                : share >= 0.7
                  ? { label: "Almost full", tone: "waiting" as const }
                  : { label: "Fine", tone: "live" as const };
          return (
            <li key={title}>
              <div>
                <b>{title}</b>
                <StatusTag status={status} />
              </div>
              <p>{!on ? "New photos aren't checked now." : used === null ? "The count couldn't be read. Refresh to try again." : `${whole(used)} of ${whole(limit)} ${words}. ${reset}`}</p>
              {on && used !== null && (
                <div className={styles.bar} aria-hidden>
                  <span style={{ width: `${Math.min(100, 100 * share)}%` }} />
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

const SHARE: Partial<Record<Subscription["billingFrequency"], string>> = {
  Yearly: "Paid once a year. This is one month of it",
  Quarterly: "Paid every 3 months. This is one month of it",
  Weekly: "Paid every week. This is a whole month",
};

function Spending({ services, total, rate, show }: { services: Subscription[]; total: number | null | undefined; rate: number | null; show: (usd: number) => string }) {
  const paid = paidActiveSubscriptions(services)
    .map((service) => ({ service, usd: estimatedMonthlyUSD([service], rate) }))
    .filter(({ usd }) => usd !== 0)
    .sort((a, b) => (b.usd ?? 0) - (a.usd ?? 0));
  const why = ({ liveCost, billingFrequency, purpose }: Subscription) =>
    [purpose, liveCost ? (liveCost.periodStart ? `So far since ${dateOnly(liveCost.periodStart)}` : "So far this month") : SHARE[billingFrequency]].filter(Boolean).join(". ");
  return (
    <Panel title="Where does the money go?" note="What we pay in a month, the biggest first.">
      {paid.length ? (
        <dl className={styles.lines}>
          {paid.map(({ service, usd }) => (
            <div key={service.id}>
              <dt>
                {service.vendor}
                <span>{why(service)}</span>
              </dt>
              <dd>{usd === null ? "Unknown" : show(usd)}</dd>
              {!!total && usd !== null && (
                <span className={styles.bar} aria-hidden>
                  <span style={{ width: `${(100 * usd) / total}%` }} />
                </span>
              )}
            </div>
          ))}
          <div className={styles.sum}>
            <dt>Total</dt>
            <dd>{typeof total === "number" ? show(total) : "Unknown"}</dd>
          </div>
        </dl>
      ) : (
        <Text variant="text-sm" color="color-white-400">
          No paid services are written down.
        </Text>
      )}
      <Text variant="text-xs" color="color-white-400">
        Only what is written down in <Link href="/service-payments" className={styles.link}>Services</Link> is counted.
      </Text>
    </Panel>
  );
}
