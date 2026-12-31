import { describe, expect, it } from "vitest";
import { inDays, money, renewalsWithin } from "@/lib/renewals";
import type { Subscription } from "@/types/subscription";

const service = (changes: Partial<Subscription>) =>
  ({ id: "1", vendor: "Contabo", purpose: "", amount: "48.50", currency: "USD", billingFrequency: "Monthly", status: "Active", autoRenewal: "On", ...changes }) as Subscription;

describe("renewalsWithin", () => {
  // 11 PM UTC on 31 December is already 1 January in India.
  const now = Date.parse("2026-12-31T23:00:00Z");
  const days = (...services: Partial<Subscription>[]) => renewalsWithin(14, services.map(service), now).map((renewal) => renewal.daysLeft);

  it("counts days from today's date in India, soonest first", () => {
    expect(days({ nextBillingDate: "2027-01-15" }, { nextBillingDate: "2027-01-01" }, { nextBillingDate: "2027-01-02" })).toEqual([0, 1, 14]);
  });

  it("leaves out later and past dates, and services without one", () => {
    expect(days({ nextBillingDate: "2027-01-16" }, { nextBillingDate: "2026-12-31" }, { nextBillingDate: "" }, {})).toEqual([]);
  });

  it("leaves out free, paused and cancelled services", () => {
    const nextBillingDate = "2027-01-05";
    expect(days({ nextBillingDate, amount: "0.00" }, { nextBillingDate, status: "Paused" }, { nextBillingDate, status: "Cancelled" })).toEqual([]);
    expect(days({ nextBillingDate, status: "Trial" })).toEqual([4]);
  });

  it("says when it ends instead, and what pay-as-you-go cost so far", () => {
    const liveCost = { amount: "3.20", currency: "USD", periodStart: "", fetchedAt: "", error: "", services: [] };
    expect(renewalsWithin(14, [service({ nextBillingDate: "2027-01-05", autoRenewal: "Off", liveCost })], now)[0]).toMatchObject({ renews: false, amount: "3.20" });
  });
});

it("writes days and money", () => {
  expect([0, 1, 5].map(inDays)).toEqual(["today", "tomorrow", "in 5 days"]);
  expect(money("1234.5", "USD")).toBe("$1,234.50");
  expect(money(10, "not a currency")).toBe("10.00 not a currency");
});
