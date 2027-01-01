import { describe, expect, it } from "vitest";
import { toSortOut, versionStatus, type PolicyAnswer, type PolicyVersion } from "@/components/policies/policies";

const version = (changes: Partial<PolicyVersion> = {}): PolicyVersion => ({ version: "2026-12-30", important: true, summary: ["First."], text_url: "https://app.test/legal/a.pdf", text: "ok", people: 3, ...changes });
const answer = (changes: Partial<PolicyAnswer> = {}): PolicyAnswer => ({
  terms: { url: "https://site.test/terms", page: "ok", changes: [version()] },
  privacy: { url: "https://site.test/privacy", page: "ok", changes: [version()] },
  asking_members: "everyone",
  ...changes,
});
const titles = (changes: Partial<PolicyAnswer>) => toSortOut(answer(changes)).map(({ title }) => title);

describe("what is left to sort out", () => {
  it("is nothing when the pages are public, the texts saved and members asked", () => {
    expect(toSortOut(answer())).toEqual([]);
  });

  it("names a page behind the password, a text nobody saved and a link without a file", () => {
    expect(
      titles({
        terms: { url: "", page: "locked", changes: [version({ version: "2027-02-01", text_url: "", text: undefined }), version({ text: "missing" })] },
        privacy: { url: "", page: "missing", changes: [version()] },
      }),
    ).toEqual(["The Terms of service isn't public", "Terms of service, 1 Feb 2027: the text isn't saved", "Terms of service, 30 Dec 2026: the text isn't saved", "The Privacy policy page doesn't exist"]);
  });

  it("doesn't raise an alarm when a site only didn't answer", () => {
    expect(titles({ terms: { url: "", page: "unknown", changes: [version({ text: "unknown" })] } })).toEqual([]);
  });

  it("says to switch the members' question on only when both pages are public", () => {
    expect(toSortOut(answer({ asking_members: "nobody" }))[0].what).toContain("can be switched on");
    expect(toSortOut(answer({ asking_members: "some", privacy: { url: "", page: "locked", changes: [version()] } })).at(-1)).toEqual({ title: "Only some members are asked to agree", what: "Switch it on (TERMS_ASK_MEMBERS) once both pages are public." });
  });
});

it("a version is live from its own day until the next one starts", () => {
  const changes = ["2027-03-01", "2027-02-01", "2026-12-30"].map((day) => version({ version: day }));
  const at = (now: string) => changes.map((_, i) => versionStatus(changes, i, new Date(now)).label);
  expect(at("2027-02-10T12:00:00Z")).toEqual(["Starts later", "Live", "Replaced"]);
  expect(at("2027-03-01T00:00:00Z")).toEqual(["Live", "Replaced", "Replaced"]);
});
