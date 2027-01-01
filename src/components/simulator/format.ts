import { money } from "@/lib/renewals";

export const whole = (value: number) => Math.round(value).toLocaleString("en-US");

/** "1.62 TB", "11 GB". Cloudflare counts 1,000 GB to a TB. */
export function gigabytes(value: number): string {
  const [amount, unit] = value >= 1000 ? [value / 1000, "TB"] : [value, "GB"];
  return `${amount.toLocaleString("en-US", { maximumFractionDigits: amount < 10 ? 2 : 1 })} ${unit}`;
}

export type Currency = "USD" | "INR";

/** From 100 on, without the cents: these are estimates. */
export function cash(value: number, currency: Currency): string {
  return Math.abs(value) < 100 ? money(value, currency) : money(Math.round(value), currency).replace(/\.00$/, "");
}

/** For an axis: "$1.5K". */
export const shortCash = (value: number, currency: Currency) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency, notation: "compact", minimumFractionDigits: 0, maximumFractionDigits: 1 }).format(value);
export const short = (value: number) => new Intl.NumberFormat("en-US", { notation: "compact", minimumFractionDigits: 0, maximumFractionDigits: 1 }).format(value);
