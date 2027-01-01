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

/** "2.1": an important change starts a new whole number, a small one adds to the second. */
export function versionNumbers(changes: PolicyVersion[]): string[] {
  let whole = 0;
  let small = 0;
  return changes
    .toReversed()
    .map(({ important }) => {
      if (important || whole === 0) [whole, small] = [whole + 1, 0];
      else small += 1;
      return `${whole}.${small}`;
    })
    .toReversed();
}

export interface LogEntry {
  name: string;
  number: string;
  version: string;
  kind: "First version" | "Important" | "Small";
  summary: string[];
}

/** Every version of both documents in one list, newest first. */
export function changeLog(answer: PolicyAnswer): LogEntry[] {
  return DOCUMENTS.flatMap(({ id, name }) => {
    const { changes } = answer[id];
    const numbers = versionNumbers(changes);
    return changes.map(({ version, important, summary }, i): LogEntry => ({
      name,
      number: numbers[i],
      version,
      kind: i === changes.length - 1 ? "First version" : important ? "Important" : "Small",
      summary,
    }));
  }).sort((a, b) => b.version.localeCompare(a.version));
}

/** The one in force, one that starts later, or a replaced one. travingat.com is in Framer, so this can't say what is on it. */
export function versionStatus(changes: PolicyVersion[], index: number, now = new Date()): Status {
  const today = day(now);
  if (changes[index].version > today) return { label: "Starts later", tone: "waiting" };
  return changes.findIndex(({ version }) => version <= today) === index ? { label: "Current", tone: "live" } : { label: "Replaced", tone: "neutral" };
}
