/** Every number that can be changed on the page: its name in plain words, what it starts at and its limits. */

interface Input {
  label: string;
  start: number;
  /** What it means, or where it comes from. */
  note?: string;
  /** In dollars: shown in rupees when those are chosen. */
  money?: boolean;
  /** Shown after the number, such as "%". */
  unit?: string;
  min?: number;
  max?: number;
  /** Has a slider, up to this. */
  slider?: number;
  /** Only whole numbers. */
  whole?: boolean;
}

const percent = { unit: "%", max: 100 };

export const INPUTS = {
  // The ones that matter most, always on the page.
  free: { label: "Free users", start: 10_000, slider: 100_000, whole: true },
  monthly: { label: "Subscribers paying monthly", start: 100, slider: 1000, whole: true },
  yearly: { label: "Subscribers paying yearly", start: 400, slider: 2000, whole: true },
  monthPrice: { label: "Price for a month", start: 9, money: true },
  yearPrice: { label: "Price for a year", start: 49, money: true },
  freePhotos: { label: "Photos of a free user", start: 200, slider: 2000, note: "On average. 10 countries with 20 photos each is 200" },
  paidPhotos: { label: "Photos of a subscriber", start: 1000, slider: 2000, note: "On average. 20 countries with 50 photos each is 1,000" },
  videos: { label: "Videos of a subscriber", start: 10, max: 10, slider: 10, note: "On the Nomad home page, 10 at most" },
  // How fast we grow
  growth: { label: "New free users each month", start: 10, ...percent, note: "10% means 1,000 new ones when we have 10,000" },
  upgrades: { label: "Free users who start paying", start: 0.5, ...percent, note: "Each month. 0.5% is 1 in 200" },
  leavers: { label: "Subscribers who stop paying", start: 4, ...percent, note: "Each month. 4% is 1 in 25" },
  // How people use Travingat
  active: { label: "Users who visit in a month", start: 40, ...percent },
  views: { label: "Visits to each active profile", start: 100, note: "In a month, from anyone" },
  fresh: { label: "New photos each month", start: 10, ...percent, note: "10% means 1 in 10 of all photos was added this month" },
  emails: { label: "Emails to each active user", start: 2, note: "In a month, such as sign-in codes" },
  played: { label: "Videos that play in one visit", start: 4, max: 10, note: "All 10 if they start by themselves" },
  // File sizes
  photoKB: { label: "Size of one photo", start: 500, unit: "KB", note: "After we make it smaller" },
  videoMB: { label: "Size of one video", start: 25, unit: "MB" },
  // Our bills
  base: { label: "Services we pay for", start: 220.26, money: true, note: "Each month: servers, Framer and so on" },
  fee: { label: "Payment company's share", start: 3, ...percent, note: "Of every payment. We haven't chosen one yet" },
  moderated: { label: "Check every new photo for nudity", start: 1, max: 1, whole: true },
  photoCheck: { label: "Checking 1,000 photos", start: 1, money: true, note: "Amazon's US price" },
  storage: { label: "Storing 1,000 GB for a month", start: 15, money: true, note: "Cloudflare's price" },
  appPrice: { label: "One more website server", start: 27.14, money: true, note: "Each month" },
  mediaPrice: { label: "One more photo server", start: 49.56, money: true, note: "Each month" },
  // What we can handle today
  emailLimit: { label: "Emails we can send in a day", start: 500, min: 1, note: "Our Gmail limit" },
  checkLimit: { label: "Photos we check in a month", start: 20_000, note: "Our own limit. Photos after it go online unchecked" },
  appCapacity: { label: "People on the site at once", start: 1500, min: 1, note: "From our load test in December" },
  speed: { label: "Photos we process in a minute", start: 220, min: 1, note: "From our load test in December" },
} satisfies Record<string, Input>;

export type Key = keyof typeof INPUTS;
export type Values = Record<Key, number>;

export const KEYS = Object.keys(INPUTS) as Key[];
export const input = (key: Key): Input => INPUTS[key];
export const START = Object.fromEntries(KEYS.map((key) => [key, INPUTS[key].start])) as Values;

/** Keeps a number inside what makes sense. */
export function within(key: Key, value: number): number {
  const { min = 0, max = 1e9, whole } = input(key);
  const kept = Math.min(max, Math.max(min, Number.isFinite(value) ? value : 0));
  return whole ? Math.round(kept) : kept;
}

/** What was changed, for the address: a link then opens the same scenario, and keeps following the rest. */
export const toAddress = (changed: Partial<Values>) => Object.fromEntries(Object.entries(changed).map(([key, value]) => [key, String(value)]));

export const fromAddress = (params: URLSearchParams): Partial<Values> =>
  Object.fromEntries(KEYS.filter((key) => params.get(key) && Number.isFinite(Number(params.get(key)))).map((key) => [key, within(key, Number(params.get(key)))]));
