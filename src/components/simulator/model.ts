import type { Values } from "./inputs";

/** Amazon's price for each photo falls at 1 and 10 million a month. */
const CHECK_STEPS = [
  { upTo: 1e6, share: 1 },
  { upTo: 1e7, share: 0.8 },
  { upTo: Infinity, share: 0.6 },
];
/** What hardly changes the result, so it is not on the page. */
const VIDEO_MINUTE_CHECK = 0.1; // dollars, Amazon's US price
const VIDEO_MINUTES = 0.25;
const EMAILS_1000 = 0.1; // dollars, Amazon SES
const FREE_GB = 10; // Cloudflare R2, as are the next ones
const WRITES = { free: 1, price: 4.5, perPhoto: 3 }; // millions, dollars a million; the upload, the photo and its thumbnail
const READS = { free: 10, price: 0.36, photosPerVisit: 30, notCached: 0.1 };
const VISIT_MINUTES = 2;
/** The busiest moment compared with the average. */
const PEAK = 15;
/** The share of the day the photo server can be busy. */
const BUSY = 0.6;
const MINUTES = 30 * 24 * 60;
const DAYS = 30;
/** Without this, 1,300 GB stored as 1300.0000000001 would be billed as 1,301. */
const roundUp = (value: number) => Math.ceil(value - 1e-8);
/** Cloudflare bills whole millions of requests, past the free ones. */
const requests = (count: number, free: number, price: number) => Math.max(0, roundUp(count / 1e6 - free)) * price;

export const COSTS = [
  { id: "base", label: "Services we already pay for" },
  { id: "checks", label: "Checking photos for nudity" },
  { id: "storage", label: "Storing photos and videos" },
  { id: "payments", label: "Payment company's share" },
  { id: "servers", label: "More servers" },
  { id: "email", label: "Sending emails" },
] as const;
export type CostId = (typeof COSTS)[number]["id"];

/** One month with this many free users and subscribers. */
export function month(v: Values, free: number, paid: number) {
  // With no subscribers, 80% of the first ones are taken to pay yearly.
  const subscribers = v.monthly + v.yearly;
  const yearly = subscribers ? v.yearly / subscribers : 0.8;
  const each = (1 - yearly) * v.monthPrice + (yearly * v.yearPrice) / 12;
  const revenue = paid * each;

  const photos = free * v.freePhotos + paid * v.paidPhotos;
  const videos = paid * v.videos;
  const photosGB = (photos * v.photoKB) / 1e6;
  const videosGB = (videos * v.videoMB) / 1000;
  const storedGB = photosGB + videosGB;

  const share = v.fresh / 100;
  const newPhotos = photos * share;
  const newVideos = videos * share;
  const active = ((free + paid) * v.active) / 100;
  const views = active * v.views;
  const paidViews = ((paid * v.active) / 100) * v.views;
  const played = Math.min(v.played, v.videos);
  const plays = paidViews * played;
  const loaded = (((free * Math.min(v.freePhotos, READS.photosPerVisit) + paid * Math.min(v.paidPhotos, READS.photosPerVisit)) * v.active) / 100) * v.views;
  const reads = (loaded + plays) * READS.notCached;
  const writes = newPhotos * WRITES.perPhoto + newVideos;

  let checks = 0;
  if (v.moderated) {
    let from = 0;
    for (const { upTo, share: part } of CHECK_STEPS) {
      checks += (Math.max(0, Math.min(newPhotos, upTo) - from) / 1000) * v.photoCheck * part;
      from = upTo;
    }
    checks += newVideos * VIDEO_MINUTES * VIDEO_MINUTE_CHECK;
  }

  const visitors = (views * VISIT_MINUTES * PEAK) / MINUTES;
  const capacity = v.speed * MINUTES * BUSY;
  const appServers = Math.max(0, roundUp(visitors / v.appCapacity) - 1);
  const mediaServers = Math.max(0, roundUp(newPhotos / capacity) - 1);
  const emails = active * v.emails;
  const emailsADay = emails / DAYS;

  const costs: Record<CostId, number> = {
    base: v.base,
    checks,
    storage: (Math.max(0, roundUp(storedGB - FREE_GB)) * v.storage) / 1000 + requests(writes, WRITES.free, WRITES.price) + requests(reads, READS.free, READS.price),
    servers: appServers * v.appPrice + mediaServers * v.mediaPrice,
    email: emailsADay > v.emailLimit ? (emails / 1000) * EMAILS_1000 : 0,
    payments: (revenue * v.fee) / 100,
  };
  const cost = Object.values(costs).reduce((sum, one) => sum + one, 0);
  return {
    free, paid, yearly, each, revenue, costs, cost, left: revenue - cost,
    photos, videos, photosGB, videosGB, storedGB,
    newPhotos, views, visitors, capacity, appServers, mediaServers, emails, emailsADay, visitMB: played * v.videoMB,
  };
}
export type Month = ReturnType<typeof month>;

/** The fewest subscribers that pay for everything, with the free users as they are. Null when no number does. */
export function breakEven(v: Values): number | null {
  const one = month(v, v.free, 1);
  const keeps = one.revenue - one.costs.payments;
  if (keeps <= 0) return null;
  // Every other cost only grows with subscribers: a number that can't pay today's bill can be skipped.
  let paid = 0;
  for (let step = 0; step < 2000; step++) {
    const { left, cost, costs } = month(v, v.free, paid);
    if (left >= -1e-7) return paid;
    paid = Math.max(paid + 1, Math.ceil((cost - costs.payments) / keeps - 1e-9));
    if (paid > 1e9) return null;
  }
  return null;
}

export const MONTHS = 24;
/** Today and the months after it. The monthly and yearly plans keep their shares. */
export function growth(v: Values): Month[] {
  const months = [month(v, v.free, v.monthly + v.yearly)];
  for (let i = 1; i <= MONTHS; i++) {
    const { free, paid } = months[i - 1];
    const upgrading = (free * v.upgrades) / 100;
    months.push(month(v, free + (free * v.growth) / 100 - upgrading, paid + upgrading - (paid * v.leavers) / 100));
  }
  return months;
}

export interface Limit {
  id: "email" | "app" | "media" | "checks";
  now: number;
  most: number;
  /** The first month it is too much: 0 is now, null is not within the months shown. */
  passed: number | null;
}

/** What we can handle today, the first to become too small first. */
export function limits(v: Values, months: Month[]): Limit[] {
  const all: [Limit["id"], number, (one: Month) => number][] = [
    ["email", v.emailLimit, (one) => one.emailsADay],
    ["app", v.appCapacity, (one) => one.visitors],
    ["media", months[0].capacity, (one) => one.newPhotos],
  ];
  if (v.moderated) all.push(["checks", v.checkLimit, (one) => one.newPhotos]);
  return all
    .map(([id, most, of]) => {
      const passed = months.findIndex((one) => of(one) > most);
      return { id, most, now: of(months[0]), passed: passed < 0 ? null : passed };
    })
    .sort((a, b) => (a.passed ?? Infinity) - (b.passed ?? Infinity) || b.now / (b.most || 1) - a.now / (a.most || 1));
}
