/** Terms and privacy: every version, its text over the whole window and as a PDF, the change log, and writing and publishing the next one. */
import { readFileSync } from "node:fs";
import type { Page } from "@playwright/test";
import { backend, expect, fitsTheScreen, test } from "./helpers";

const rowsOf = (page: Page, name: string) => page.getByRole("table", { name }).getByRole("row").filter({ has: page.getByRole("cell") });
const superAdmin = (page: Page, baseURL?: string) => page.context().addCookies([{ name: "admin_session", value: "super", url: baseURL! }]);

test("every version opens over the whole window", async ({ signedIn: page, viewport }) => {
  await page.goto("/policies");
  const terms = rowsOf(page, "Terms of service");
  for (const words of ["1.0", "30 Dec 2026", "Current", "24"]) await expect(terms.last()).toContainText(words);
  await expect(page.getByText(/\blive\b/i)).toHaveCount(0);
  await fitsTheScreen(page);

  for (const name of ["Terms of service", "Privacy policy", "Change log"]) {
    await page.getByRole("button", { name, exact: true }).click();
    await expect(rowsOf(page, name).first()).toBeVisible();
    for (const row of await rowsOf(page, name).all()) await expect(row.getByRole("button", { name: /^View / })).toBeVisible();
    await fitsTheScreen(page);
  }
  await expect(rowsOf(page, "Change log").last().getByRole("listitem")).toHaveCSS("font-size", /^14(\.0\d*)?px$/); // like the other cells
  await page.reload(); // the tab is in the address
  await expect(rowsOf(page, "Change log")).toHaveCount(3);

  await page.getByRole("button", { name: "View Terms of service 1.0" }).click();
  const reader = page.getByRole("dialog", { name: "Terms of service 1.0" });
  await expect(reader.getByRole("heading", { name: "Acceptance of terms" })).toBeInViewport();
  const box = (await reader.boundingBox())!;
  expect([box.x, box.y, box.width, box.height]).toEqual([0, 0, viewport!.width, viewport!.height]);
  await expect(reader.getByRole("button", { name: "Edit" })).toHaveCount(0); // published
  await fitsTheScreen(page);
  const [file] = await Promise.all([page.waitForEvent("download"), reader.getByRole("button", { name: "Download PDF" }).click()]);
  expect(file.suggestedFilename()).toBe("travingat-terms-1.0.pdf");
  expect(readFileSync(await file.path(), "latin1")).toMatch(/^%PDF-/);
  await reader.getByRole("button", { name: "Close" }).click();
  await expect(reader).toBeHidden();
});

test("a long text is on pages: no line is cut between two, no heading is left behind", async ({ signedIn: page, isMobile }) => {
  test.skip(isMobile, "phones show one long sheet");
  const words = (i: number) => "You accept these rules. ".repeat((i % 7) + 1);
  const rows = Array.from({ length: 50 }, (_, i) => `| Row ${i} | ${words(i)} |`).join("\n");
  const parts = Array.from({ length: 30 }, (_, i) => `## ${i + 1}. Part\n\n${words(i * 3)}\n\n- ${words(i)}\n  - ${words(i + 2)}\n- Two`).join("\n\n");
  const answer = { version: "2026-12-30", number: "1.0", important: true, summary: ["First."], text: `${parts}\n\n| A | B |\n| --- | --- |\n${rows}\n\nThe end.\n`, updated_at: "", updated_by: "", published_by: "", people: 1 };
  await page.route("**/api/policies", (route) => route.fulfill({ json: { terms: { versions: [answer] }, privacy: { versions: [answer] } } }));
  await page.goto("/policies");
  await page.getByRole("button", { name: "View Terms of service 1.0" }).click();
  const reader = page.getByRole("dialog", { name: "Terms of service 1.0" });
  const text = reader.getByRole("region", { name: "Text", exact: true });
  const count = reader.getByText(/^Page \d+ of \d+$/);
  await expect(count).toHaveText(/^Page 1 of ([5-9]|\d\d)$/);
  const before = await count.textContent();
  const cut = () =>
    text.evaluate((view) => {
      const gaps = [...view.querySelectorAll("[aria-hidden] > div")].map((gap) => gap.parentElement!.getBoundingClientRect());
      const lines: string[] = [];
      const walker = document.createTreeWalker(view, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        const range = document.createRange();
        range.selectNodeContents(walker.currentNode);
        // The box of a line is a little higher than its letters.
        if ([...range.getClientRects()].some((line) => gaps.some((gap) => line.bottom - 4 > gap.top && line.top + 4 < gap.bottom))) lines.push(walker.currentNode.textContent!);
      }
      const alone = [...view.querySelectorAll("h2")].filter((heading) => {
        const [top, next] = [heading.getBoundingClientRect().top, heading.nextElementSibling!.getBoundingClientRect().top];
        return gaps.some((gap) => top < gap.top && next > gap.top);
      });
      return { gaps: gaps.length, lines: lines.filter((line) => line.trim()), alone: alone.map((heading) => heading.textContent) };
    });
  const gaps = Number(before!.split(" ").at(-1)) - 1;
  await expect.poll(cut).toEqual({ gaps, lines: [], alone: [] });
  for (const name of ["Zoom in", "Fit to width", "Zoom out"]) {
    await reader.getByRole("button", { name }).click();
    await expect.poll(cut).toEqual({ gaps, lines: [], alone: [] });
    await expect(count).toHaveText(before!); // the same pages at every size
  }
  await reader.getByRole("navigation").getByRole("link", { name: "20. Part" }).click();
  await expect(reader.getByRole("heading", { name: "20. Part" })).toBeInViewport();
  await expect(count).not.toHaveText(before!);
  await expect(page).toHaveURL(/\/policies$/);
  await reader.getByRole("button", { name: "Hide the contents" }).click();
  await expect(reader.getByRole("navigation")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(reader).toBeHidden();
});

test("a super admin pastes a new text, saves the draft and publishes it", async ({ signedIn: page, baseURL }) => {
  await superAdmin(page, baseURL);
  await page.goto("/policies");
  await page.getByRole("button", { name: "Update Terms of service" }).click();
  const editor = page.getByRole("dialog", { name: "Update Terms of service" });
  const text = editor.getByRole("textbox", { name: "Text", exact: true });
  await expect(text).toHaveValue(/Acceptance of terms/);
  await expect(text).toBeFocused();
  // All of it is selected, so the new text takes its place.
  await text.evaluate((area) => {
    const clipboardData = new DataTransfer();
    clipboardData.setData("text/html", "<h2>New rules</h2><p>Be <b>kind</b>.</p><ul><li>No spam</li></ul>");
    clipboardData.setData("text/plain", "New rules Be kind. No spam");
    area.dispatchEvent(new ClipboardEvent("paste", { clipboardData, bubbles: true, cancelable: true }));
  });
  await expect(text).toHaveValue("## New rules\n\nBe **kind**.\n\n- No spam");
  await fitsTheScreen(page);

  await editor.getByRole("button", { name: "Save draft" }).click();
  await expect(editor.getByText("Write what changed. Members and the public see this.")).toBeVisible();
  await editor.getByRole("textbox", { name: "What changed" }).fill("New rules about spam.\n\nClearer words.");
  await editor.getByRole("checkbox", { name: "Important change" }).check();
  await editor.getByRole("button", { name: "Save draft" }).click();

  const draft = page.getByRole("dialog", { name: "Terms of service 2.0", exact: true });
  await expect(draft.getByRole("heading", { name: "New rules" })).toBeVisible();
  await expect(draft.getByRole("region", { name: "What changed" }).getByRole("listitem")).toHaveText(["New rules about spam.", "Clearer words."]);
  await fitsTheScreen(page);
  await draft.getByRole("button", { name: "Publish" }).click();
  const confirm = page.getByRole("dialog", { name: "Publish Terms of service 2.0?" });
  await expect(confirm.getByLabel("Starts on")).toHaveValue(new Date().toISOString().slice(0, 10));
  await confirm.getByRole("button", { name: "Publish" }).click();
  await expect(draft).toBeHidden();
  await expect(rowsOf(page, "Terms of service").first()).toContainText("Current");
  await expect(rowsOf(page, "Terms of service").last()).toContainText("Replaced");
  const devportal = "/api/internal/devportal/policies/terms";
  expect(await backend.calls()).toEqual([`PUT ${devportal}/draft`, `PUT ${devportal}/draft`, `POST ${devportal}/publish`]);
});

test("other admins can edit, not publish, and nobody can with a blank left", async ({ signedIn: page, baseURL }) => {
  await page.goto("/policies?tab=privacy");
  await page.getByRole("button", { name: "View Privacy policy 2.0" }).click();
  const draft = page.getByRole("dialog", { name: "Privacy policy 2.0", exact: true });
  await expect(draft.getByText("1 blank to fill in before it can be published.")).toBeVisible();
  await expect(draft.getByRole("button", { name: "Publish" })).toHaveCount(0);
  // Nor by asking the server directly.
  const refused = await page.request.post("/api/policies/privacy/publish", { data: { starts_on: "2099-01-01", updated_at: "" } });
  expect([refused.status(), (await refused.json()).message]).toEqual([403, "Only a super admin can publish."]);
  expect(await backend.calls()).toEqual([]);

  // Closing with changes asks first.
  await draft.getByRole("button", { name: "Edit" }).click();
  const editor = page.getByRole("dialog", { name: "Update Privacy policy" });
  await expect(editor.getByRole("checkbox")).toBeChecked();
  await editor.getByRole("textbox", { name: "What changed" }).fill("Other words.");
  await editor.getByRole("button", { name: "Cancel" }).click();
  await page.getByRole("button", { name: "Close without saving" }).click();
  await expect(editor).toBeHidden();

  await superAdmin(page, baseURL);
  await page.reload();
  await page.getByRole("button", { name: "View Privacy policy 2.0" }).click();
  await expect(draft.getByRole("button", { name: "Publish" })).toBeDisabled();
});

test("says so when the backend is down, or older", async ({ signedIn: page }) => {
  await page.route("**/api/policies", (route) => route.fulfill({ status: 404, json: { message: "older" } }));
  await page.goto("/policies");
  await expect(page.getByText("Not on production yet")).toBeVisible();
  await expect(page.getByRole("button", { name: "Open Dev" })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Update/ })).toHaveCount(0);
  await page.unroute("**/api/policies");
  await backend.down();
  await page.reload();
  await expect(page.getByText("The versions couldn't be loaded")).toBeVisible();
  await backend.up();
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(rowsOf(page, "Terms of service").first()).toBeVisible();
});
