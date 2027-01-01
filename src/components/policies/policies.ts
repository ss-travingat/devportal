import type { Status } from "@/components/ui";

/** "locked": behind the site password. "unknown": the site didn't answer clearly. */
export type TextCheck = "ok" | "locked" | "missing" | "unknown";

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
  page: TextCheck;
  /** Newest first. */
  changes: PolicyVersion[];
}

/** The backend's devportal/policies.py, with the checks of src/app/api/policies. */
export interface PolicyAnswer {
  terms: PolicyDocument;
  privacy: PolicyDocument;
  asking_members: "everyone" | "some" | "nobody";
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

/** What has to be done before existing members can be asked to agree, in order. */
export function nextSteps({ terms, privacy, asking_members }: PolicyAnswer): { title: string; status: string; done: boolean }[] {
  const versions = [...terms.changes, ...privacy.changes];
  const saved = versions.filter(({ text_url, text }) => text_url && text !== "missing").length;
  const pages = [terms.page, privacy.page];
  const open = pages.filter((page) => page === "ok").length;
  return [
    { title: "Save every text as a PDF", status: `${saved} of ${versions.length} saved`, done: saved === versions.length },
    // A site that didn't answer clearly is no alarm, but not public either.
    { title: "Make both pages public in Framer", status: pages.includes("unknown") ? "Couldn't check" : `${open} of ${pages.length} public`, done: open === pages.length },
    { title: "Ask existing members to agree", status: { everyone: "On", some: "On for some", nobody: "Off" }[asking_members], done: asking_members === "everyone" },
  ];
}
