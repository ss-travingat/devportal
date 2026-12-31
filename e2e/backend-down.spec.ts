/** When the backend can't be reached, the pages say so. They never show zeros or empty lists as if those were real. */
import { backend, expect, test } from "./helpers";

test.afterEach(() => backend.up());

test("Media Engine keeps the last numbers with a warning, and recovers by itself", async ({ signedIn: page }) => {
  await page.goto("/media-engine");
  await expect(page.getByText("kyoto-temple-morning.jpg").first()).toBeVisible();
  await backend.down();
  await expect(page.getByText("may be out of date")).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText(/17,191/).first()).toBeVisible();
  await backend.up();
  await expect(page.getByText("may be out of date")).toHaveCount(0, { timeout: 30_000 });
});

test("Media Engine, Home and Services say it when they open", async ({ signedIn: page }) => {
  await backend.down();
  await page.goto("/media-engine");
  await expect(page.getByText("The queue couldn't be loaded")).toBeVisible();
  await expect(page.getByText(/The queue is empty|0 jobs/)).toHaveCount(0);

  await expect(page.locator("dd").filter({ hasText: /\d/ })).toHaveCount(0);

  await page.goto("/");
  await expect(page.getByRole("link", { name: /^Failed jobs/ })).toContainText("Couldn't load");
  await expect(page.getByRole("link", { name: /^Renewals/ })).toContainText("Couldn't load");
  await expect(page.locator("dd").filter({ hasText: /^[\d$]/ })).toHaveCount(0);
  await backend.up();
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("link", { name: /^Failed jobs/ })).toContainText("14 failed");
  await expect(page.getByRole("button", { name: "Try again" })).toHaveCount(0);
  await backend.down();

  await page.goto("/service-payments");
  await expect(page.getByText("couldn't be loaded")).toBeVisible();
  await expect(page.getByText(/No services|0 services/)).toHaveCount(0);
  await backend.up();
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.locator("table").getByText("Cloudflare")).toBeVisible();
});
