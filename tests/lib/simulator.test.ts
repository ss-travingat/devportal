import { describe, expect, it } from "vitest";
import { fromAddress, KEYS, START, toAddress, within, type Values } from "@/components/simulator/inputs";
import { breakEven, growth, limits, month } from "@/components/simulator/model";

/** What Ravi's calculator assumed: no photo moderation, and a slower media server. */
const RAVI: Values = { ...START, videos: 4, moderated: 0, speed: 43, appCapacity: 1000 };
const now = (v: Values) => month(v, v.free, v.monthly + v.yearly);

describe("the simulator", () => {
  it("gives the same answers as Ravi's calculator with its assumptions", () => {
    const start = now(RAVI);
    expect(start.revenue).toBeCloseTo(2533.33, 2);
    expect(start.cost).toBeCloseTo(220.26 + 19.35 + 76, 2);
    expect(start.storedGB).toBeCloseTo(1300, 6);
    expect(breakEven(RAVI)).toBe(48);
    // His screenshot: 3.22 million photos, 110 subscribers.
    const shown = now({ ...RAVI, monthly: 10, yearly: 100, freePhotos: 311 });
    expect([shown.revenue, shown.cost, shown.left].map((one) => one.toFixed(2))).toEqual(["498.33", "259.38", "238.96"]);
    expect(shown.photos).toBeCloseTo(3_220_000, 3);
  });

  it("counts photo moderation, cheaper after a million", () => {
    const v = { ...START, videos: 0 };
    expect(now(v).newPhotos).toBe(250_000);
    expect(now(v).costs.checks).toBeCloseTo(250);
    expect(now({ ...v, fresh: 100 }).costs.checks).toBeCloseTo(1000 + 1500 * 0.8);
    expect(now({ ...v, moderated: 0 }).costs.checks).toBe(0);
    // 500 subscribers with 10 videos of 15 seconds, a tenth of them new: 125 minutes.
    expect(now(START).costs.checks - 250).toBeCloseTo(12.5);
  });

  it("pays for email only past the Gmail limit, and for servers only when they are full", () => {
    expect(now(START).costs.email).toBe(0);
    const big = now({ ...START, free: 100_000 });
    expect(big.emailsADay).toBeGreaterThan(500);
    expect(big.costs.email).toBeCloseTo((big.emails / 1000) * 0.1);
    expect([now(START).appServers, big.appServers]).toEqual([0, 1]);
    expect(now({ ...START, fresh: 100, speed: 43 }).mediaServers).toBe(2);
    expect(now({ ...START, fresh: 100 }).mediaServers).toBe(0);
  });

  it("finds the fewest subscribers that cover the costs", () => {
    for (const v of [START, { ...START, free: 60_000 }, { ...START, fee: 10 }]) {
      const even = breakEven(v)!;
      expect(month(v, v.free, even).left).toBeGreaterThanOrEqual(-1e-6);
      expect(month(v, v.free, even - 1).left).toBeLessThan(0);
    }
    expect(breakEven({ ...START, monthPrice: 0, yearPrice: 0 })).toBeNull();
  });

  it("grows month by month and says when each limit is passed", () => {
    const months = growth(START);
    expect(months).toHaveLength(25);
    expect(months[1].free).toBeCloseTo(10_000 * 1.095);
    expect(months[1].paid).toBeCloseTo(500 + 50 - 20);
    const all = limits(START, months);
    expect(all[0]).toMatchObject({ id: "checks", passed: 0 });
    const email = all.find(({ id }) => id === "email")!;
    expect(months[email.passed!].emailsADay).toBeGreaterThan(500);
    expect(months[email.passed! - 1].emailsADay).toBeLessThanOrEqual(500);
    expect(limits({ ...START, moderated: 0 }, months).map(({ id }) => id)).not.toContain("checks");
  });

  it("stays a number whatever is typed", () => {
    const zero = Object.fromEntries(KEYS.map((key) => [key, within(key, 0)])) as Values;
    const huge = Object.fromEntries(KEYS.map((key) => [key, within(key, 1e12)])) as Values;
    for (const v of [zero, huge]) {
      expect(Object.values(now(v).costs).every(Number.isFinite)).toBe(true);
      expect(growth(v).every(({ cost, free, paid }) => [cost, free, paid].every(Number.isFinite))).toBe(true);
      breakEven(v);
    }
    expect([within("free", -5), within("active", 250), within("free", NaN), within("free", 1.6)]).toEqual([0, 100, 0, 2]);
  });

  it("keeps changes in the address", () => {
    const changed = { free: 20_000, upgrades: 0.25 };
    expect(fromAddress(new URLSearchParams(toAddress(changed)))).toEqual(changed);
    expect(fromAddress(new URLSearchParams("free=abc&active=900&fee="))).toEqual({ active: 100 });
  });
});
