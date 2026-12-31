import { expect, fitsTheScreen, test } from "./helpers";

/** Each page, and something only its own data can show. */
const PAGES: [string, string | RegExp][] = [
  ["/", /17,191/],
  ["/media-engine", "kyoto-temple-morning.jpg"],
  ["/media-engine/m3", "santorini.jpg"],
  ["/media-portal", "kyoto-temple-morning.jpg"],
  ["/media-moderation", /Live, recording only/],
  ["/service-payments", "Cloudflare"],
  ["/tech-docs", "Runbook"],
  ["/tech-docs/Runbook", "Runbook"],
  ["/changelog", /v0\.3/],
  ["/changelog/v0.3", /v0\.3/],
  ["/framer-components", /Get Featured/],
];

for (const [path, shows] of PAGES)
  test(`${path} opens`, async ({ signedIn: page }) => {
    await page.goto(path);
    // This page only loads its list a minute after it opens (to be fixed in Phase 6).
    if (path === "/media-portal") await page.getByRole("button", { name: /refresh/i }).click();
    await expect(page.locator("main").getByText(shows).filter({ visible: true }).first()).toBeVisible();
    await fitsTheScreen(page);
  });
