import { describe, expect, it } from "vitest";
import { nextSteps, versionStatus, type PolicyAnswer, type PolicyVersion } from "@/components/policies/policies";

const version = (changes: Partial<PolicyVersion> = {}): PolicyVersion => ({ version: "2026-12-30", important: true, summary: ["First."], text_url: "https://app.test/legal/a.pdf", text: "ok", people: 3, ...changes });
const answer = (changes: Partial<PolicyAnswer> = {}): PolicyAnswer => ({
  terms: { url: "https://site.test/terms", page: "ok", changes: [version()] },
  privacy: { url: "https://site.test/privacy", page: "ok", changes: [version()] },
  asking_members: "everyone",
  ...changes,
});
const steps = (changes: Partial<PolicyAnswer> = {}) => nextSteps(answer(changes)).map(({ status, done }) => [status, done]);

describe("the next steps", () => {
  it("are all done when the texts are saved, the pages public and members asked", () => {
    expect(steps()).toEqual([["2 of 2 saved", true], ["2 of 2 public", true], ["On", true]]);
  });

  it("count a text nobody saved, a link without a file, and a page behind the password", () => {
    expect(
      steps({
        terms: { url: "", page: "locked", changes: [version({ version: "2027-02-01", text_url: "", text: undefined }), version({ text: "missing" })] },
        asking_members: "nobody",
      }),
    ).toEqual([["1 of 3 saved", false], ["1 of 2 public", false], ["Off", false]]);
  });

  it("don't call a page closed, or a text lost, when a site only didn't answer", () => {
    expect(steps({ terms: { url: "", page: "unknown", changes: [version({ text: "unknown" })] }, asking_members: "some" })).toEqual([["2 of 2 saved", true], ["Couldn't check", false], ["On for some", false]]);
  });
});

it("a version is live from its own day until the next one starts", () => {
  const changes = ["2027-03-01", "2027-02-01", "2026-12-30"].map((day) => version({ version: day }));
  const at = (now: string) => changes.map((_, i) => versionStatus(changes, i, new Date(now)).label);
  expect(at("2027-02-10T12:00:00Z")).toEqual(["Starts later", "Live", "Replaced"]);
  expect(at("2027-03-01T00:00:00Z")).toEqual(["Live", "Replaced", "Replaced"]);
});
