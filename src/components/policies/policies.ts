import type { Status } from "@/components/ui";

/** One version of a document, from the backend (users/policies.py). */
export interface PolicyVersion {
  /** The day it starts, or null while it is the draft. */
  version: string | null;
  /** "2.1": an important change starts a new whole number, a small one adds to the second. */
  number: string;
  important: boolean;
  /** What changed, one plain sentence each. */
  summary: string[];
  /** The text itself, in Markdown. */
  text: string;
  updated_at: string;
  updated_by: string;
  published_by: string;
  /** How many people agreed to it, or saw it. */
  people: number;
}

export const DOCUMENTS = [
  { id: "terms", name: "Terms of service", answered: "Agreed" },
  { id: "privacy", name: "Privacy policy", answered: "Seen by" },
] as const;

export type PolicyId = (typeof DOCUMENTS)[number]["id"];

/** Both documents: the draft first, then the newest version. */
export type Policies = Record<PolicyId, { versions: PolicyVersion[] }>;

/** What the editor saves. */
export interface DraftChanges {
  text: string;
  summary: string[];
  important: boolean;
}

/** The one in force, one that isn't yet, or a replaced one. */
export function versionStatus(versions: PolicyVersion[], index: number, now = new Date()): Status {
  const today = now.toISOString().slice(0, 10);
  const { version } = versions[index];
  if (!version) return { label: "Draft", tone: "waiting" };
  if (version > today) return { label: "Starts later", tone: "waiting" };
  const current = versions.findIndex((other) => other.version && other.version <= today);
  return current === index ? { label: "Current", tone: "live" } : { label: "Replaced", tone: "neutral" };
}

/** A version as a row of a table. */
export interface PolicyRow extends PolicyVersion {
  id: PolicyId;
  name: string;
  status: Status;
  kind: "First version" | "Important" | "Small";
}

export function policyRows(policies: Policies, id: PolicyId): PolicyRow[] {
  const { versions } = policies[id];
  const { name } = DOCUMENTS.find((document) => document.id === id)!;
  return versions.map((version, i) => ({
    ...version,
    id,
    name,
    status: versionStatus(versions, i),
    kind: i === versions.length - 1 ? "First version" : version.important ? "Important" : "Small",
  }));
}

/** Every version of both documents in one list: the drafts, then newest first. */
export const changeLog = (policies: Policies): PolicyRow[] =>
  DOCUMENTS.flatMap(({ id }) => policyRows(policies, id)).sort((a, b) => (b.version ?? "9").localeCompare(a.version ?? "9"));

/** What a person still has to write in a draft, such as "[FILL IN: postal address]". The backend refuses to publish with one left. */
export const blanks = (text: string): string[] => text.match(/\[FILL IN[^\]]*\]?/gi) ?? [];
