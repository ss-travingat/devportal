import { describe, expect, it } from "vitest";
import { pastedText } from "@/components/policies/pastedText";
import { blanks, changeLog, versionStatus, type PolicyVersion } from "@/components/policies/policies";
import { policyPdf } from "@/lib/policy-pdf";

const version = (changes: Partial<PolicyVersion> = {}): PolicyVersion => ({
  version: "2026-12-30",
  number: "1.0",
  important: true,
  summary: ["First."],
  text: "Words.",
  updated_at: "2026-12-30T00:00:00+00:00",
  updated_by: "",
  published_by: "",
  people: 0,
  ...changes,
});

it("a version is current from its own day until the next one starts; a draft never is", () => {
  const versions = [null, "2027-03-01", "2027-02-01", "2026-12-30"].map((day) => version({ version: day }));
  const at = (now: string) => versions.map((_, i) => versionStatus(versions, i, new Date(now)).label);
  expect(at("2027-02-10T12:00:00Z")).toEqual(["Draft", "Starts later", "Current", "Replaced"]);
  expect(at("2027-03-01T00:00:00Z")).toEqual(["Draft", "Current", "Replaced", "Replaced"]);
});

it("the change log has both documents, a draft first, then newest first", () => {
  const log = changeLog({
    terms: { versions: [version({ version: "2027-02-01", number: "2.0" }), version()] },
    privacy: { versions: [version({ version: null, number: "1.1", important: false }), version()] },
  });
  expect(log.map(({ name, number, version, kind }) => [name, number, version, kind])).toEqual([
    ["Privacy policy", "1.1", null, "Small"],
    ["Terms of service", "2.0", "2027-02-01", "Important"],
    ["Terms of service", "1.0", "2026-12-30", "First version"],
    ["Privacy policy", "1.0", "2026-12-30", "First version"],
  ]);
});

it("finds what still has to be filled in", () => {
  expect(blanks("[FILL IN: name] and [Fill in: an address\n")).toEqual(["[FILL IN: name]", "[Fill in: an address\n"]);
  expect(blanks("See [the policy](/privacy).")).toEqual([]);
});

describe("a pasted text becomes Markdown", () => {
  it("from Google Docs", () => {
    const html = `<meta charset="utf-8"><b style="font-weight:normal;" id="docs-internal-guid-1">
      <h1 dir="ltr"><span style="font-weight:400">Terms of service</span></h1>
      <h2 dir="ltr"><span style="font-weight:700">1. Who&nbsp;can join</span></h2>
      <p dir="ltr"><span style="font-weight:700">Age. </span><span style="font-weight:400">You are 18 or over. See our </span><a href="https://app.travingat.com/privacy"><span>Privacy policy</span></a><span>.</span></p><br>
      <ul><li dir="ltr"><p><span>No spam</span></p></li><li><p><span>No threats</span></p></li><ul><li><p>Of any kind</p></li></ul></ul>
      <ol><li><p>First</p></li><li><p>Second</p></li></ol></b>`;
    expect(pastedText(html, "Terms of service\n1. Who can join\nAge. You are")).toBe(
      "## Terms of service\n\n## 1. Who can join\n\n**Age.** You are 18 or over. See our [Privacy policy](https://app.travingat.com/privacy).\n\n- No spam\n- No threats\n  - Of any kind\n\n1. First\n2. Second",
    );
  });

  it("from Word, whose lists are paragraphs, and from a web page with a table", () => {
    const word = `<html><head><style>p{}</style></head><body><h3>Rules</h3><p class="MsoListParagraphCxSpFirst"><span>·<span>&nbsp;&nbsp; </span></span>One</p><p class="MsoListParagraphCxSpLast">·&nbsp;Two</p><p class="MsoNormal"><b>Limits</b><b>:</b> none</p></body></html>`;
    expect(pastedText(word, "Rules")).toBe("### Rules\n\n- One\n- Two\n\n**Limits:** none");
    const web = `<div><div>Kept for:<br><br>a year</div><table><tr><th>What</th><th>How long</th></tr><tr><td>Logs</td><td>A|B</td></tr></table><script>alert(1)</script></div>`;
    expect(pastedText(web, "Kept for")).toBe("Kept for:\n\na year\n\n| What | How long |\n| --- | --- |\n| Logs | A\\|B |");
  });

  it("plain words and Markdown stay as they are", () => {
    expect(pastedText("", "Words")).toBeNull();
    // An editor such as VS Code copies Markdown with colours.
    expect(pastedText("<div><span style='color:red'>## Rules</span></div>", "## Rules\n\n- One")).toBeNull();
  });
});

it("makes a PDF of everything a text can hold", () => {
  const long = Array.from({ length: 60 }, (_, i) => `## ${i + 1}. Rules\n\nYou accept **these** rules, see [ours](https://app.travingat.com/terms).\n\n- One\n  - Two\n\n1. First\n\n| A | B |\n| --- | --- |\n| ₹500 | → |`).join("\n\n");
  const pdf = policyPdf("Terms of service", "Version 1.0", long);
  expect(pdf.getNumberOfPages()).toBeGreaterThan(5);
  const raw = pdf.output();
  for (const words of ["(You )", "(accept )", "(Rs. )", "(500 )", "(1.)", "(->"]) expect(raw).toContain(words);
  expect(raw).not.toMatch(/\*\*|\]\\?\(|---/);
});
