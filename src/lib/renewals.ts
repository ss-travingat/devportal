import type { Subscription } from "@/types/subscription";
import { isFreeSubscription } from "./spend";

export interface Renewal {
  id: string;
  vendor: string;
  /** "25.00" and "USD". */
  amount: string;
  currency: string;
  /** YYYY-MM-DD */
  date: string;
  daysLeft: number;
  /** False when it won't renew by itself: it ends then. */
  renews: boolean;
}

const DAY = 86_400_000;

/** Today's date in India, as YYYY-MM-DD: the billing dates have no time of their own. */
const todayInIndia = (now: number) => new Date(now + 5.5 * 3_600_000).toISOString().slice(0, 10);

/** Paid services that renew or end within `days`, the first one first. */
export function renewalsWithin(days: number, services: Subscription[], now = Date.now()): Renewal[] {
  const today = Date.parse(todayInIndia(now));
  return services
    .filter((service) => ["Active", "Trial"].includes(service.status) && !isFreeSubscription(service))
    .flatMap((service): Renewal[] => {
      const date = service.nextBillingDate ?? "";
      const daysLeft = Math.round((Date.parse(date) - today) / DAY);
      if (!(daysLeft >= 0 && daysLeft <= days)) return [];
      const { id, vendor } = service;
      // Pay-as-you-go: what it has cost so far.
      const { amount, currency } = service.liveCost ?? service;
      return [{ id, vendor, amount, currency, date, daysLeft, renews: service.autoRenewal !== "Off" }];
    })
    .sort((a, b) => a.daysLeft - b.daysLeft);
}

/** "today", "tomorrow", "in 5 days" */
export const inDays = (days: number) => (days === 0 ? "today" : days === 1 ? "tomorrow" : `in ${days} days`);

/** "$25.00", or "25.00 XYZ" for a currency the browser doesn't know. */
export function money(amount: string | number, currency: string): string {
  const value = Number(amount);
  if (!Number.isFinite(value)) return `${amount} ${currency}`;
  try {
    return value.toLocaleString("en-US", { style: "currency", currency });
  } catch {
    return `${value.toFixed(2)} ${currency}`;
  }
}
