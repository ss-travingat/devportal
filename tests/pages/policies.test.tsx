import { expect, it } from "vitest";
import { versionStatus, type PolicyVersion } from "@/components/policies/policies";

const version = (changes: Partial<PolicyVersion> = {}): PolicyVersion => ({ version: "2026-12-30", important: true, summary: ["First."], text_url: "https://app.test/legal/a.pdf", text: "ok", people: 3, ...changes });
it("a version is live from its own day until the next one starts", () => {
  const changes = ["2027-03-01", "2027-02-01", "2026-12-30"].map((day) => version({ version: day }));
  const at = (now: string) => changes.map((_, i) => versionStatus(changes, i, new Date(now)).label);
  expect(at("2027-02-10T12:00:00Z")).toEqual(["Starts later", "Live", "Replaced"]);
  expect(at("2027-03-01T00:00:00Z")).toEqual(["Live", "Replaced", "Replaced"]);
});
