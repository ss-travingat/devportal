/** Revenue and costs: change numbers, read the results, and share the scenario. */
import { expect, fitsTheScreen, test } from "./helpers";

test("numbers change the results, stay in the address, and can be reset", async ({ signedIn: page }) => {
  await page.goto("/revenue-costs");
  const results = page.getByRole("region", { name: "Results" });
  await expect(results).toContainText("$2,533");
  // What we already pay comes from Services: 73.50 a month in the sample.
  await expect(results).toContainText("$432");
  const free = page.getByRole("textbox", { name: "Free users", exact: true });
  await free.fill("100,000");
  await expect(results).toContainText("$313");
  await expect(page).toHaveURL(/\?free=100000$/);
  await page.reload();
  await expect(free).toHaveValue("100,000");
  await expect(page.getByText("Was 10,000")).toBeVisible();
  await page.getByRole("textbox", { name: "Subscribers paying yearly", exact: true }).fill("0");
  await expect(results).toContainText("Loss");
  await page.getByRole("slider", { name: "Free users, slider" }).press("Home");
  await expect(free).toHaveValue("0");
  await page.getByRole("button", { name: "Reset" }).click();
  await expect(free).toHaveValue("10,000");
  await expect(page).toHaveURL(/revenue-costs$/);
  await fitsTheScreen(page);
});

test("the other numbers are folded away, and switching off the photo check saves its cost", async ({ signedIn: page }) => {
  await page.goto("/revenue-costs");
  const services = page.getByRole("textbox", { name: "Services we pay for" });
  await expect(services).toBeHidden();
  await page.getByText("Our bills", { exact: true }).click();
  await expect(services).toHaveValue("73.5");
  const upgrades = page.getByRole("region", { name: "When do we need to upgrade?" });
  await expect(upgrades).toContainText("Checking photos for nudity");
  await page.getByText("Check every new photo for nudity").click();
  await expect(upgrades).not.toContainText("Checking photos for nudity");
  await expect(page.getByRole("region", { name: "Results" })).toContainText("$170");
});

test("the chart is read with the arrow keys, and as a table", async ({ signedIn: page }) => {
  await page.goto("/revenue-costs");
  await page.getByRole("button", { name: "Next 2 years" }).click();
  await page.getByRole("img", { name: /in the next 2 years/ }).focus();
  await page.keyboard.press("End");
  await expect(page.getByRole("status").filter({ hasText: "Month 24" })).toContainText("earned");
  await page.getByText("Show as a table").click();
  await expect(page.getByText("88,296").filter({ visible: true })).toBeVisible();
  await fitsTheScreen(page);
});
