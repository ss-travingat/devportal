/** Tech docs and changelog: search, filters, diagrams and the way around. */
import { expect, test } from "./helpers";

test("search finds text inside the documents and leads to it", async ({ signedIn: page }) => {
  await page.goto("/tech-docs");
  const search = page.getByLabel("Search the tech docs");
  await expect(async () => {
    await search.fill("");
    await search.pressSequentially("wireguard down", { delay: 20 });
    await expect(page.getByText(/^Found in \d+ documents?$/)).toBeVisible({ timeout: 3000 });
  }).toPass();
  await expect(search).toHaveValue("wireguard down");
  await expect(page).toHaveURL(/\?q=wireguard\+down$/);
  await page.getByRole("link", { name: /Media server or WireGuard down/ }).first().click();
  await expect(page).toHaveURL(/\/tech-docs\/Runbook#/);
  await expect(page.getByRole("heading", { name: /Media server or WireGuard down/ })).toBeInViewport();
  // Back to the same results.
  await page.goBack();
  await expect(search).toHaveValue("wireguard down");
  await expect(page.getByText(/^Found in/)).toBeVisible();
  await page.getByRole("button", { name: "Clear search" }).click();
  await expect(page.getByRole("heading", { name: "Architecture", exact: true })).toBeVisible();
});

test("a search that can't load says so and can be tried again", async ({ signedIn: page }) => {
  let down = true;
  await page.route("**/api/docs?parts=1", (route) => (down ? route.fulfill({ status: 500 }) : route.continue()));
  await page.goto("/tech-docs?q=redis");
  const retry = page.getByRole("button", { name: "Try again" });
  await expect(retry).toBeVisible();
  down = false;
  await retry.click();
  await expect(page.getByText(/^Found in/)).toBeVisible();
});

test("a document has its contents, diagrams and neighbours", async ({ signedIn: page, isMobile }) => {
  await page.goto("/tech-docs/Media-Engine");
  const diagram = page.getByRole("group", { name: /^Diagram: 1a\. Where it runs/ });
  await expect(diagram.locator("svg")).toBeVisible();
  // As wide as its frame.
  const [drawn, frame] = await Promise.all([diagram.locator("svg").boundingBox(), diagram.boundingBox()]);
  expect(drawn!.width).toBeGreaterThan(frame!.width * 0.8);

  if (isMobile) await page.getByText("On this page").filter({ visible: true }).click();
  await page.getByRole("navigation", { name: "On this page" }).filter({ visible: true }).getByRole("link", { name: "7. Scheduled jobs" }).click();
  await expect(page.getByRole("heading", { name: "7. Scheduled jobs" })).toBeInViewport();
  await page.getByRole("link", { name: /^Next/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Servers & Network" })).toBeVisible();
});

test("the changelog filters, keeps them in the address and clears them", async ({ signedIn: page }) => {
  await page.goto("/changelog");
  await expect(page.getByText(/^\d+ releases$/)).toBeVisible();
  await expect(async () => {
    await page.getByRole("combobox", { name: "Feature" }).selectOption("Reports");
    await expect(page).toHaveURL(/tag=Reports/, { timeout: 1000 });
  }).toPass();
  await page.reload();
  await expect(page.getByRole("combobox", { name: "Feature" })).toHaveValue("Reports");
  await page.getByRole("link", { name: "Members can appeal a removal" }).click();
  await expect(page).toHaveURL(/\/changelog\/v0\.3#members-can-appeal-a-removal$/);
  await expect(page.getByRole("heading", { name: "Members can appeal a removal" })).toBeInViewport();
  await page.goBack();
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(page).toHaveURL(/\/changelog$/);
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page).toHaveURL(/page=2$/);
  await expect(page.getByRole("button", { name: "Previous" })).toBeEnabled();
});
