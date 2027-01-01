/** The frame around every page, Home, and the page for an address that doesn't exist. */
import { expect, fitsTheScreen, test } from "./helpers";

test("the menu opens every page and marks the open one", async ({ signedIn: page, isMobile }) => {
  await page.goto("/");
  for (const name of ["Media engine", "Asset uploads", "Photo moderation", "Tech docs", "Changelog", "Terms and privacy", "Services", "Revenue and costs", "Framer components"]) {
    if (isMobile) await page.getByRole("button", { name: "Open menu" }).click();
    const link = page.getByRole("navigation", { name: "Main" }).filter({ visible: true }).getByRole("link", { name, exact: true });
    await link.click();
    // The page and its link have the same name.
    await expect(page.locator("main").getByRole("heading", { level: 1, name, exact: true })).toBeVisible();
    if (isMobile) await expect(page.getByRole("dialog", { name: "Menu" })).toBeHidden();
    else await expect(link).toHaveAttribute("aria-current", "page");
  }
});

test("the sidebar stays collapsed after a reload, from the first paint", async ({ signedIn: page, isMobile }) => {
  test.skip(isMobile, "phones have the menu instead");
  await page.goto("/tech-docs/Runbook");
  await page.getByRole("button", { name: "Collapse sidebar" }).click();
  await page.mouse.move(900, 500);
  const main = page.locator("main");
  await expect.poll(async () => (await main.boundingBox())!.x).toBe(68);

  // Without the page's code: what is seen before it starts.
  await page.route("**/*.js*", (route) => route.abort());
  await page.reload({ waitUntil: "commit" });
  // Not the document list, which is an <aside> too.
  await expect(page.locator("aside").filter({ has: page.getByRole("navigation", { name: "Main" }) })).toBeVisible();
  expect((await main.boundingBox())!.x).toBe(68);
  await page.unroute("**/*.js*");

  await page.reload();
  // Pointing at it shows it in full, over the page.
  await expect(async () => {
    await page.mouse.move(900, 500);
    await page.mouse.move(30, 300);
    await expect(page.getByRole("button", { name: "Keep sidebar open" })).toBeVisible({ timeout: 1000 });
  }).toPass();
  expect((await main.boundingBox())!.x).toBe(68);
  await page.getByRole("button", { name: "Keep sidebar open" }).click();
  await expect.poll(async () => (await main.boundingBox())!.x).toBe(240);
});

test("Home shows what needs attention", async ({ signedIn: page }) => {
  // The stand-in backend's "now".
  await page.clock.setFixedTime(new Date("2027-01-01T06:30:00Z"));
  await page.goto("/");
  await expect(page.getByRole("link", { name: /^Failed jobs/ })).toContainText("14 failed");
  const cloudflare = page.getByRole("link", { name: /^Cloudflare/ });
  await expect(cloudflare).toContainText("Renews in 10 days, on 11 Jan 2027");
  await expect(cloudflare).toContainText("$25.00");
  // Free and paused services don't renew.
  await expect(page.getByRole("link", { name: /^(Vercel|Framer\b(?! comp))/ })).toHaveCount(0);
  await expect(page.locator("dl")).toContainText("$73.50");
  await expect(page.getByRole("link", { name: /^v\d/ })).toHaveAttribute("href", /^\/changelog\/v/);
  await fitsTheScreen(page);
});

for (const path of ["/nothing-here", "/changelog/v999", "/framer-components/nothing"])
  test(`${path} says the page doesn't exist`, async ({ signedIn: page }) => {
    await page.goto(path);
    await expect(page.getByText("This page doesn't exist")).toBeVisible();
    await page.getByRole("link", { name: "Go to Home" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Home" })).toBeVisible();
  });
