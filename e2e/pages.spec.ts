import { expect, fitsTheScreen, test } from "./helpers";

/** Each page, and something only its own data can show. */
const PAGES: [string, string | RegExp][] = [
  ["/", /17,191/],
  ["/media-engine", "kyoto-temple-morning.jpg"],
  ["/media-engine/m3", "santorini.jpg"],
  ["/media-portal", "kyoto-temple-morning.jpg"],
  ["/media-moderation", /Live, recording only/],
  ["/service-payments", "Cloudflare"],
  ["/revenue-costs", "Monthly expenses"],
  ["/tech-docs", "Runbook"],
  ["/tech-docs/Runbook", "Runbook"],
  ["/changelog", /v0\.3/],
  ["/changelog/v0.3", /v0\.3/],
  ["/policies", "Clearer words about photos."],
  ["/framer-components", /Get Featured/],
];

for (const [path, shows] of PAGES)
  test(`${path} opens`, async ({ signedIn: page }) => {
    await page.goto(path);
    await expect(page.locator("main").getByText(shows).filter({ visible: true }).first()).toBeVisible();
    await fitsTheScreen(page);
  });
