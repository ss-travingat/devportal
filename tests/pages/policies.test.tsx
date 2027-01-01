import { expect, it } from "vitest";
import { changeLog, versionNumbers, versionStatus, type PolicyVersion } from "@/components/policies/policies";

const version = (changes: Partial<PolicyVersion> = {}): PolicyVersion => ({ version: "2026-12-30", important: true, summary: ["First."], text_url: "https://app.test/legal/a.pdf", text: "ok", people: 3, ...changes });
it("a version is current from its own day until the next one starts", () => {
  const changes = ["2027-03-01", "2027-02-01", "2026-12-30"].map((day) => version({ version: day }));
  const at = (now: string) => changes.map((_, i) => versionStatus(changes, i, new Date(now)).label);
  expect(at("2027-02-10T12:00:00Z")).toEqual(["Starts later", "Current", "Replaced"]);
  expect(at("2027-03-01T00:00:00Z")).toEqual(["Current", "Replaced", "Replaced"]);
});

it("numbers the versions: an important change is a whole number, a small one a point", () => {
  const changes = [false, true, false, false, true].map((important) => version({ important }));
  expect(versionNumbers(changes)).toEqual(["2.1", "2.0", "1.2", "1.1", "1.0"]);
  expect(versionNumbers([])).toEqual([]);
});

it("the change log has both documents, newest first", () => {
  const log = changeLog({
    terms: { changes: [version({ version: "2027-02-01", summary: ["18 or over."] }), version()] },
    privacy: { changes: [version({ version: "2027-03-01", important: false }), version()] },
  });
  expect(log.map(({ name, number, version, kind }) => [name, number, version, kind])).toEqual([
    ["Privacy policy", "1.1", "2027-03-01", "Small"],
    ["Terms of service", "2.0", "2027-02-01", "Important"],
    ["Terms of service", "1.0", "2026-12-30", "First version"],
    ["Privacy policy", "1.0", "2026-12-30", "First version"],
  ]);
  expect(log[1].summary).toEqual(["18 or over."]);
});
