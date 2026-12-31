import { useQuery } from "@tanstack/react-query";
import type { Total } from "@/components/ui";
import { money, renewalsWithin } from "@/lib/renewals";
import { estimatedMonthlyUSD } from "@/lib/spend";
import type { EngineStats } from "@/types/media";
import type { Subscription } from "@/types/subscription";

/** How many days ahead a renewal shows on Home. */
export const RENEWS_WITHIN = 14;

/** Fails when the backend can't be reached: the API then answers with zeros marked is_offline, which are not real. */
async function load<T>(url: string): Promise<T> {
  const response = await fetch(url, { cache: "no-store" });
  const data = await response.json();
  if (!response.ok || data?.is_offline || data?.error) throw new Error(`${url} couldn't be loaded (${response.status})`);
  return data;
}

// Fresh numbers on every visit, with the last ones showing meanwhile.
const useData = <T>(url: string) => useQuery({ queryKey: ["home", url], queryFn: () => load<T>(url), staleTime: 0 });

/** What Home shows. A value is undefined while it loads, and null when it couldn't be loaded. */
export function useHome() {
  const engine = useData<EngineStats>("/api/media-engine/stats");
  const uploads = useData<{ total: number }>("/api/media-engine/uploads?filter=live");
  const services = useData<Subscription[]>("/api/subscriptions");
  const rate = useData<{ USD_TO_INR: number }>("/api/fx");

  // After a failed refresh the last numbers are no longer true, so they are not shown.
  const from = <T, V>({ data, isPending, isError }: { data?: T; isPending: boolean; isError: boolean }, pick: (data: T) => V) =>
    isPending ? undefined : isError || data === undefined ? null : (pick(data) ?? null);

  const jobs = from(engine, (stats) => stats.job_counts);
  // The exchange rate is only needed for services paid in rupees; without it the sum can't be right.
  const perMonth = rate.isPending ? undefined : from(services, (all) => estimatedMonthlyUSD(all, from(rate, (r) => r.USD_TO_INR) ?? null));

  // The backend lists the newest 150 uploads at most, and counts only those.
  const totals: Total[] = [
    { label: "Files", value: from(engine, (stats) => stats.total_media) },
    { label: "Jobs running or waiting", value: jobs && jobs.pending + jobs.processing + (jobs.retrying ?? 0) },
    { label: "Space saved", value: from(engine, (stats) => (stats.total_media > 0 ? `${stats.savings_pct}%` : "0%")) },
    { label: "Asset uploads", value: from(uploads, (list) => (list.total >= 150 ? "150+" : list.total)) },
    { label: "Active services", value: from(services, (all) => all.filter((service) => service.status === "Active").length) },
    { label: "Services per month", value: typeof perMonth === "number" ? money(perMonth, "USD") : perMonth },
  ];

  const failed = [engine, uploads, services, rate].filter((query) => query.isError);
  return {
    failedJobs: jobs && jobs.failure,
    renewals: from(services, (all) => renewalsWithin(RENEWS_WITHIN, all)),
    totals,
    /** Asks again for what couldn't be loaded. Left out when everything was. */
    retry: failed.length ? () => failed.forEach((query) => query.refetch()) : undefined,
    retrying: failed.some((query) => query.isFetching),
  };
}
