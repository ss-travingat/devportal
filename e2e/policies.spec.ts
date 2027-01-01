/** Terms and privacy: every version, its saved text, and the change log. */
import { readFileSync } from "node:fs";
import { backend, expect, fitsTheScreen, test } from "./helpers";

test("shows one document at a time", async ({ signedIn: page }) => {
  await page.goto("/policies");
  const terms = page.getByRole("table", { name: "Terms of service" });
  const rows = terms.getByRole("row").filter({ has: page.getByRole("cell") });
  await expect(rows).toHaveCount(2);
  await expect(rows.first()).toContainText("1 Jan 2027");
  await expect(rows.first()).toContainText("1.1");
  await expect(rows.first()).toContainText("Current");
  await expect(rows.last()).toContainText("1.0");
  await expect(rows.last()).toContainText("24");
  await expect(rows.last().getByRole("link", { name: "View" })).toHaveAttribute("href", /\/legal\/terms-2026-12-30\.pdf$/);
  const [file] = await Promise.all([page.waitForEvent("download"), rows.last().getByRole("link", { name: "Download PDF" }).click()]);
  expect(file.suggestedFilename()).toBe("travingat-terms-2026-12-30.pdf");
  expect(readFileSync(await file.path(), "utf8")).toBe("%PDF-1.4 /site/legal/terms-2026-12-30.pdf");
  await fitsTheScreen(page);

  await page.getByRole("button", { name: "Privacy policy" }).click();
  await expect(terms).toHaveCount(0);
  const privacy = page.getByRole("table", { name: "Privacy policy" });
  await expect(privacy).toContainText("Not saved");
  await expect(privacy.getByRole("link")).toHaveCount(0);
  await page.reload(); // the tab is in the address
  await expect(privacy).toBeVisible();
  await fitsTheScreen(page);

  await page.getByRole("button", { name: "Change log" }).click();
  const log = page.getByRole("table", { name: "Change log" }).getByRole("row").filter({ has: page.getByRole("cell") });
  await expect(log).toHaveCount(3);
  await expect(log.first()).toContainText("Terms of service 1.1");
  await expect(log.first()).toContainText("Clearer words about photos.");
  await expect(log.last()).toContainText("Privacy policy 1.0");
  await expect(log.first().getByRole("listitem")).toHaveCSS("font-size", /^14(\.0\d*)?px$/); // like the other cells
  await expect(page.getByText(/\blive\b/i)).toHaveCount(0);
  await fitsTheScreen(page);
});

test("only gives out saved texts, and only to someone signed in", async ({ signedIn: page, playwright, baseURL }) => {
  const ask = async (query: string) => (await page.request.get(`/api/policies/download?${query}`)).status();
  expect(await ask("document=terms&version=2026-12-30")).toBe(200);
  expect(await ask("document=terms&version=2020-01-01")).toBe(404);
  expect(await ask("document=privacy&version=2026-12-30")).toBe(502); // a link, but no PDF behind it
  expect(await ask("document=https://example.com&version=2026-12-30")).toBe(400);
  const stranger = await playwright.request.newContext({ baseURL });
  expect((await stranger.get("/api/policies/download?document=terms&version=2026-12-30")).status()).toBe(401);
  await stranger.dispose();
});

test("says so when the server doesn't have the versions yet", async ({ signedIn: page }) => {
  await page.route("**/api/policies", (route) => route.fulfill({ status: 404, json: {} }));
  await page.goto("/policies");
  await expect(page.getByText("The versions show here after the next backend release on production.")).toBeVisible();
});

test("offers another try when the backend is down", async ({ signedIn: page, isMobile }) => {
  test.skip(isMobile, "the same code");
  await backend.down();
  await page.goto("/policies");
  await expect(page.getByText("The versions couldn't be loaded")).toBeVisible();
  await backend.up();
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("table", { name: "Terms of service" })).toBeVisible();
});
