/** What a status colour means. The same on every page. */
export type Tone = "live" | "waiting" | "problem" | "neutral";

export interface Status {
  label: string;
  tone: Tone;
}

const DONE: Status = { label: "Done", tone: "live" };
const FAILED: Status = { label: "Failed", tone: "problem" };

/** Jobs, files and uploads. The API has more than one word for the same thing. */
const FILE: Record<string, Status> = {
  PENDING: { label: "Waiting", tone: "waiting" },
  PROCESSING: { label: "Processing", tone: "waiting" },
  RETRYING: { label: "Trying again", tone: "waiting" },
  SUCCESS: DONE,
  COMPLETED: DONE,
  DONE,
  READY: DONE,
  FAILURE: FAILED,
  ERROR: FAILED,
  EXPIRED: { label: "Expired", tone: "neutral" },
};

const SERVICE: Record<string, Status> = {
  Active: { label: "Active", tone: "live" },
  Trial: { label: "Trial", tone: "waiting" },
  "Pending Review": { label: "Needs review", tone: "waiting" },
  Paused: { label: "Paused", tone: "neutral" },
  Cancelled: { label: "Cancelled", tone: "neutral" },
};

// A new one from the backend still shows, in its own words.
export const fileStatus = (raw: string): Status => FILE[raw.toUpperCase()] ?? { label: raw, tone: "neutral" };

export const serviceStatus = (raw: string): Status => SERVICE[raw] ?? { label: raw, tone: "neutral" };
