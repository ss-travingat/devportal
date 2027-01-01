"use client";

import { Activity, Link2, RotateCcw } from "lucide-react";
import { useState, type ReactNode } from "react";
import { DataTable, FilterTabs, Page, PageHeader, StatusTag, Totals, useToast, type Column } from "@/components/ui";
import { useServices } from "@/components/services/useServices";
import { Button, Text } from "@/design-system";
import { estimatedMonthlyUSD } from "@/lib/spend";
import { Assumptions } from "./Assumptions";
import { cash, gigabytes, short, shortCash, whole } from "./format";
import { LineChart } from "./LineChart";
import { breakEven, COSTS, growth, limits, month, type CostId, type Limit, type Month } from "./model";
import { today, useUsage } from "./usage";
import { useScenario } from "./useScenario";
import styles from "./simulator.module.css";

const NOT_COUNTED = ["Salaries and taxes", "Bigger plans for our other tools, such as Vercel and Sentry", "Making videos smaller: we haven't measured that yet, and members can't upload videos yet"];

export function SimulatorView({ tabs }: { tabs: ReactNode }) {
  const { services, rate } = useServices();
  // Cloudflare's own bill is left out: storage and requests are worked out from the scenario.
  const paidFor = services.data?.filter((service) => !(service.liveCost && /cloudflare/i.test(service.vendor)));
  const real = (paidFor?.length && estimatedMonthlyUSD(paidFor, rate.data ?? null)) || undefined;
  const scenario = useScenario(real === undefined ? undefined : Math.round(real * 100) / 100);
  const toast = useToast();
  const usage = useUsage();
  const { values, rupees } = scenario;
  const rupeeRate = rupees ? rate.data : undefined;
  const show = (usd: number) => cash(usd * (rupeeRate ?? 1), rupeeRate ? "INR" : "USD");

  const now = month(values, values.free, values.monthly + values.yearly);
  const even = breakEven(values);
  const months = growth(values);
  const outgrown = limits(values, months);

  const servicesNote = real !== undefined ? "" : services.isPending ? "Loading what we pay from Services." : "What we pay couldn't be read from Services, so this starts at an estimate.";

  return (
    <div className="ds">
      <Page>
        <PageHeader
          title="Revenue and costs"
          description="How much Travingat would earn and spend in a month, if we had this many people."
          actions={
            <>
              <Button label="Reset" size="sm" variant="secondary" iconStart={<RotateCcw size={16} />} disabled={!Object.keys(scenario.changed).length} onPress={scenario.reset} />
              {usage.data && (
                <Button
                  label="Start from today's numbers"
                  size="sm"
                  variant="secondary"
                  iconStart={<Activity size={16} />}
                  onPress={() => {
                    scenario.fill(today(usage.data));
                    toast({ kind: "success", title: "Today's users and photos were filled in" });
                  }}
                />
              )}
              <Button
                label="Copy link"
                size="sm"
                iconStart={<Link2 size={16} />}
                onPress={() =>
                  navigator.clipboard.writeText(scenario.link()).then(
                    () => toast({ kind: "success", title: "The link to this scenario was copied" }),
                    () => toast({ kind: "error", title: "The link couldn't be copied" }),
                  )
                }
              />
            </>
          }
        />
        <div className={styles.tabs}>{tabs}</div>
        <section aria-label="Results" className={styles.results}>
          <Totals
            items={[
              { label: "Monthly revenue", value: show(now.revenue) },
              { label: "Monthly expenses", value: show(now.cost) },
              { label: now.left < 0 ? "Monthly deficit" : "Monthly surplus", value: show(Math.abs(now.left)) },
            ]}
          />
        </section>
        <div className={styles.under}>
          <Text variant="text-sm" color="color-white-400">
            {`Each month. ${even === null ? "At these prices, no number of subscribers pays for everything." : `We need ${whole(even)} ${even === 1 ? "subscriber" : "subscribers"} to pay for everything${now.paid >= even ? `, and have ${whole(now.paid)}.` : `. We have ${whole(now.paid)}.`}`}${rupees && !rate.data ? " The exchange rate couldn't be loaded, so amounts are in dollars." : rupeeRate ? ` $1 is ₹${rupeeRate.toFixed(2)}.` : ""}`}
          </Text>
          <FilterTabs
            label="Currency"
            tabs={[
              { id: "USD", label: "USD" },
              { id: "INR", label: "INR" },
            ]}
            value={rupees ? "INR" : "USD"}
            onChange={(to) => scenario.setRupees(to === "INR")}
          />
        </div>
        <div className={styles.columns}>
          <Assumptions scenario={scenario} rate={rupeeRate} fromServices={real !== undefined && !("base" in scenario.changed)} servicesNote={servicesNote} />
          <div className={styles.stack}>
            <Charts now={now} even={even} months={months} at={(paid) => month(values, values.free, paid)} rate={rupeeRate} />
            <Upgrades outgrown={outgrown} months={months} show={show} prices={{ app: values.appPrice, media: values.mediaPrice }} />
            <div className={styles.pair}>
              <Breakdown now={now} show={show} />
              <Usage now={now} />
            </div>
            <section className={styles.panel}>
              <Text as="h2" variant="h7">
                What these numbers leave out
              </Text>
              <ul className={styles.plain}>
                {NOT_COUNTED.map((one) => (
                  <li key={one}>{one}</li>
                ))}
              </ul>
            </section>
          </div>
        </div>
      </Page>
    </div>
  );
}

const MONTH_COLUMNS = (show: (usd: number) => string, first: Column<Month & { at: string }>): Column<Month & { at: string }>[] => [
  first,
  { key: "revenue", header: "We earn", cell: (one) => show(one.revenue) },
  { key: "cost", header: "We spend", cell: (one) => show(one.cost) },
  { key: "left", header: "Profit", cell: (one) => show(one.left) },
];

function Charts({ now, even, months, at, rate }: { now: Month; even: number | null; months: Month[]; at: (paid: number) => Month; rate?: number }) {
  const [view, setView] = useState<"paid" | "time">("paid");
  const factor = rate ?? 1;
  const currency = rate ? "INR" : "USD";
  const show = (usd: number) => cash(usd * factor, currency);
  const over = view === "time";
  // Far enough to see both where we are and where the costs are covered.
  const reach = Math.max(10, now.paid * 1.25, (even ?? 0) * 1.5);
  const size = 10 ** Math.floor(Math.log10(reach));
  const last = Math.ceil(reach / size) * size;
  const across = Array.from({ length: 101 }, (_, i) => at(Math.round((last * i) / 100)));
  const points = (over ? months : across).map((one, i) => ({ x: over ? i : one.paid, revenue: one.revenue * factor, cost: one.cost * factor }));
  const rows = over
    ? months.flatMap((one, i) => (i % 6 ? [] : [{ ...one, at: i ? `Month ${i}` : "Now" }]))
    : [0, 20, 40, 60, 80, 100].map((i) => ({ ...across[i], at: whole(across[i].paid) }));

  return (
    <section aria-label="Chart" className={styles.panel}>
      <div>
        <Text as="h2" variant="h7">
          {over ? "What happens as we grow?" : "How many subscribers do we need?"}
        </Text>
        <Text variant="text-sm" color="color-white-400">
          {over ? "Uses the numbers under “How fast we grow”." : even === null ? "The lines never cross: we always spend more than we earn." : `Where the lines cross, at ${whole(even)} subscribers, we start making a profit.`}
        </Text>
      </div>
      <div className={styles.top}>
        <FilterTabs
          label="What the chart shows"
          tabs={[
            { id: "paid", label: "By subscribers" },
            { id: "time", label: "Next 2 years" },
          ]}
          value={view}
          onChange={setView}
        />
        <div className={styles.legend}>
          <span data-line="revenue">We earn</span>
          <span data-line="cost">We spend</span>
        </div>
      </div>
      <LineChart
        key={view}
        label={over ? "What we earn and spend in the next 2 years" : "What we earn and spend by number of subscribers"}
        points={points}
        mark={over ? undefined : { x: now.paid, label: `Your number: ${whole(now.paid)}` }}
        xLabel={over ? (x) => (x ? `Month ${x}` : "Now") : short}
        yLabel={(y) => shortCash(y, currency)}
        heading={(x) => (over ? `${x ? `Month ${x}` : "Now"}: ${whole(months[x]?.paid ?? 0)} subscribers` : `${whole(x)} subscribers`)}
        money={(amount) => cash(amount, currency)}
      />
      <details className={styles.more}>
        <summary>Show as a table</summary>
        <DataTable
          label="What we earn and spend"
          columns={[
            ...MONTH_COLUMNS(show, { key: "at", header: over ? "When" : "Subscribers", kind: "main", cell: (one) => one.at }),
            ...(over ? [{ key: "free", header: "Free users", cell: (one: Month) => whole(one.free) }, { key: "paid", header: "Subscribers", cell: (one: Month) => whole(one.paid) }] : []),
          ]}
          rows={rows}
          rowKey={(one) => one.at}
          empty=""
        />
      </details>
    </section>
  );
}

const about = (value: number) => (value < 1e6 ? whole(value) : `${(value / 1e6).toFixed(1)} million`);
const when = (passed: number | null) => (passed === null ? "Fine for 2 years" : passed ? `In ${passed} ${passed === 1 ? "month" : "months"}` : "Now");

/** What becomes too small as we grow, in whole sentences. */
function Upgrades({ outgrown, months, show, prices }: { outgrown: Limit[]; months: Month[]; show: (usd: number) => string; prices: { app: number; media: number } }) {
  const words = ({ id, now, most, passed }: Limit): { title: string; today: string; then: string } => {
    const at = months[passed ?? 0];
    if (id === "email") return { title: "Emails", today: `We'd send ${about(now)} a day. Gmail lets us send ${about(most)}.`, then: passed === null ? "" : `Use a paid email service instead, about ${show(at.costs.email)} a month.` };
    if (id === "app") return { title: "Website server", today: `At the busiest moment, ${about(now)} people are on the site. It can handle ${about(most)}.`, then: `Add a second server, ${show(prices.app)} a month.` };
    if (id === "media") return { title: "Photo server", today: `People add ${about(now)} photos a month. It can handle ${about(most)}.`, then: `Add a second server, ${show(prices.media)} a month.` };
    return { title: "Checking photos for nudity", today: `People add ${about(now)} photos a month. Our limit is ${about(most)}, and the rest go online unchecked.`, then: "Raise our limit. What we spend already counts every photo." };
  };
  return (
    <section aria-label="When do we need to upgrade?" className={styles.panel}>
      <div>
        <Text as="h2" variant="h7">
          When do we need to upgrade?
        </Text>
        <Text variant="text-sm" color="color-white-400">
          What becomes too small first, if we grow as you set.
        </Text>
      </div>
      <ul className={styles.upgrades}>
        {outgrown.map((limit) => {
          const { title, today, then } = words(limit);
          return (
            <li key={limit.id}>
              <div>
                <b>{title}</b>
                <StatusTag status={{ label: when(limit.passed), tone: limit.passed === 0 ? "problem" : limit.passed === null ? "live" : "waiting" }} />
              </div>
              <p>{today}</p>
              {limit.passed !== null && then && <p>{then}</p>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Breakdown({ now, show }: { now: Month; show: (usd: number) => string }) {
  const servers = [now.appServers && `${now.appServers} for the website`, now.mediaServers && `${now.mediaServers} for photos`].filter(Boolean).join(", ");
  const why: Record<CostId, string> = {
    base: "Servers, Framer and other tools",
    checks: `${about(now.newPhotos)} new photos a month`,
    storage: `${gigabytes(now.storedGB)} in total`,
    payments: `For ${whole(now.paid)} subscribers`,
    servers,
    email: `${about(now.emails)} emails a month`,
  };
  const spent = COSTS.filter(({ id }) => now.costs[id] > 0).sort((a, b) => now.costs[b.id] - now.costs[a.id]);
  const nothing = COSTS.filter(({ id }) => !now.costs[id]).map(({ label }) => label.toLowerCase());
  return (
    <section aria-label="Where does the money go?" className={styles.panel}>
      <div>
        <Text as="h2" variant="h7">
          Where does the money go?
        </Text>
        <Text variant="text-sm" color="color-white-400">
          What we spend in a month, the biggest first.
        </Text>
      </div>
      <dl className={styles.lines}>
        {spent.map(({ id, label }) => (
          <div key={id}>
            <dt>
              {label}
              <span>{why[id]}</span>
            </dt>
            <dd>{show(now.costs[id])}</dd>
            <span className={styles.bar} aria-hidden>
              <span style={{ width: `${(100 * now.costs[id]) / now.cost}%` }} />
            </span>
          </div>
        ))}
        <div className={styles.sum}>
          <dt>Total</dt>
          <dd>{show(now.cost)}</dd>
        </div>
      </dl>
      {nothing.length > 0 && (
        <Text variant="text-xs" color="color-white-400">
          {`Nothing yet for: ${nothing.join(", ")}.`}
        </Text>
      )}
    </section>
  );
}

function Usage({ now }: { now: Month }) {
  const lines: [string, string, string][] = [
    ["Photos", about(now.photos), `They take ${gigabytes(now.photosGB)}`],
    ["Videos", about(now.videos), `They take ${gigabytes(now.videosGB)}`],
    ["New photos", about(now.newPhotos), "In a month"],
    ["Profile visits", about(now.views), "In a month"],
    ["Emails", about(now.emails), "In a month"],
    ["Opening one Nomad home page", `${whole(now.visitMB)} MB`, now.visitMB > 20 ? "Of video. That is slow and costly on mobile data" : "Of video"],
  ];
  return (
    <section aria-label="How much would people use?" className={styles.panel}>
      <div>
        <Text as="h2" variant="h7">
          How much would people use?
        </Text>
        <Text variant="text-sm" color="color-white-400">
          With everyone you entered.
        </Text>
      </div>
      <dl className={styles.lines}>
        {lines.map(([label, value, note]) => (
          <div key={label}>
            <dt>
              {label}
              <span>{note}</span>
            </dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
