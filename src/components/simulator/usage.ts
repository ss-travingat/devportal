"use client";

import { useQuery } from "@tanstack/react-query";
import { START, within, type Key, type Values } from "./inputs";

/** What the backend counts (devportal/usage.py there). */
export interface Usage {
  countedAt: string;
  newDays: number;
  activeDays: number;
  users: { total: number; new: number; active: number };
  /** ofUsers: without those of sample profiles and without an owner. */
  photos: { total: number; new: number; ofUsers: number };
  videos: { total: number };
  storedBytes: { photos: number; videos: number; deleted: number };
  /** thisMonth and today are null when the counter can't be read. */
  photoChecks: { on: boolean; thisMonth: number | null; limit: number };
  emails: { today: number | null; limit: number };
}

/** The backend doesn't have these numbers yet: it needs its next release. */
export class NotReleased extends Error {}

export const useUsage = () =>
  useQuery({
    queryKey: ["usage"],
    queryFn: async (): Promise<Usage> => {
      const response = await fetch("/api/usage", { cache: "no-store" });
      if (response.status === 404) throw new NotReleased();
      const usage = response.ok ? await response.json() : null;
      if (!usage?.users) throw new Error(`The numbers couldn't be loaded (${response.status})`);
      return usage;
    },
    retry: (times, error) => !(error instanceof NotReleased) && times < 1,
  });

export const perUser = ({ users, photos }: Usage) => (users.total ? photos.ofUsers / users.total : 0);
/** null without photos. */
export const photoKB = ({ photos, storedBytes }: Usage) => (photos.total ? storedBytes.photos / photos.total / 1000 : null);

/**
 * Today's numbers for the simulator: only what we really know. How fast we grow isn't filled in: a few weeks with few
 * users say nothing about the next two years.
 */
export function today(usage: Usage): Partial<Values> {
  const size = photoKB(usage);
  const known: Partial<Values> = {
    free: usage.users.total,
    monthly: 0,
    yearly: 0,
    freePhotos: Math.round(perUser(usage) * 10) / 10,
    ...(size ? { photoKB: Math.round(size) } : {}),
    moderated: usage.photoChecks.on ? 1 : 0,
    checkLimit: usage.photoChecks.limit,
    emailLimit: usage.emails.limit,
  };
  return Object.fromEntries((Object.entries(known) as [Key, number][]).map(([key, value]) => [key, within(key, value)]).filter(([key, value]) => START[key as Key] !== value));
}
