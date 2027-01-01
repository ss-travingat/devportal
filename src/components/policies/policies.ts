import { dateOnly, type Status } from "@/components/ui";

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
  { id: "terms", name: "Terms of service", answered: "agreed to this version" },
  { id: "privacy", name: "Privacy policy", answered: "saw this version" },
] as const;

const day = (now: Date) => now.toISOString().slice(0, 10);

/** Live, not started yet, or replaced. */
export function versionStatus(changes: PolicyVersion[], index: number, now = new Date()): Status {
  const today = day(now);
  if (changes[index].version > today) return { label: "Starts later", tone: "waiting" };
  return changes.findIndex(({ version }) => version <= today) === index ? { label: "Live", tone: "live" } : { label: "Replaced", tone: "neutral" };
}

/** What someone still has to do, most urgent first. */
export function toSortOut(answer: PolicyAnswer): { title: string; what: string }[] {
  const open = DOCUMENTS.flatMap(({ id, name }) => {
    const { page, changes } = answer[id];
    return [
      ...(page === "locked" ? [{ title: `The ${name} isn't public`, what: "Visitors are asked for the site password. Open the page to everyone in Framer." }] : []),
      ...(page === "missing" ? [{ title: `The ${name} page doesn't exist`, what: "Its address answers \"not found\". Publish it in Framer." }] : []),
      ...changes.flatMap(({ version, text_url, text }) => {
        const title = `${name}, ${dateOnly(version)}: the text isn't saved`;
        if (!text_url) return [{ title, what: "Save the page as a PDF before anyone edits it. Without it we can't show what people agreed to." }];
        return text === "missing" ? [{ title, what: "The version has a link, but there is no PDF behind it." }] : [];
      }),
    ];
  });
  const closed = DOCUMENTS.some(({ id }) => answer[id].page !== "ok");
  if (answer.asking_members !== "everyone")
    open.push({
      title: answer.asking_members === "some" ? "Only some members are asked to agree" : "Existing members aren't asked to agree yet",
      what: closed ? "Switch it on (TERMS_ASK_MEMBERS) once both pages are public." : "Both pages are public, so it can be switched on (TERMS_ASK_MEMBERS=true).",
    });
  return open;
}
