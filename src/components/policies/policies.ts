import type { Status } from "@/components/ui";

/** "unknown": the site didn't answer clearly. */
export type TextCheck = "ok" | "missing" | "unknown";

export interface PolicyVersion {
  /** The day it starts. */
  version: string;
  important: boolean;
  summary: string[];
  /** The saved text (PDF). "" when nobody saved it. */
  text_url: string;
  /** How many people agreed to it, or saw it. */
  people: number;
  /** What is behind text_url. Missing without one. */
  text?: TextCheck;
}

export interface PolicyDocument {
  /** The live page. */
  url: string;
  /** Newest first. */
  changes: PolicyVersion[];
}

/** The backend's devportal/policies.py, with the checks of src/app/api/policies. */
export interface PolicyAnswer {
  terms: PolicyDocument;
  privacy: PolicyDocument;
}

export const DOCUMENTS = [
  { id: "terms", name: "Terms of service", answered: "Agreed" },
  { id: "privacy", name: "Privacy policy", answered: "Seen by" },
] as const;

const day = (now: Date) => now.toISOString().slice(0, 10);

/** Live, not started yet, or replaced. */
export function versionStatus(changes: PolicyVersion[], index: number, now = new Date()): Status {
  const today = day(now);
  if (changes[index].version > today) return { label: "Starts later", tone: "waiting" };
  return changes.findIndex(({ version }) => version <= today) === index ? { label: "Live", tone: "live" } : { label: "Replaced", tone: "neutral" };
}
