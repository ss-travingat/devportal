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
  await expect(results).toContainText("Monthly deficit");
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

test("live data shows today's numbers, and the simulator can start from them", async ({ signedIn: page }) => {
  await page.goto("/revenue-costs?free=5000&currency=INR");
  await page.getByRole("button", { name: "Live data" }).click();
  await expect(page).toHaveURL(/\?view=live&currency=INR$/);
  await page.getByRole("button", { name: "USD" }).click();
  const today = page.getByRole("region", { name: "Today" });
  await expect(today).toContainText("412");
  await expect(today).toContainText("$73.50");
  await expect(page.getByRole("region", { name: "How close are we to our limits?" })).toContainText("372 of 500 sent today");
  await expect(page.getByRole("region", { name: "Not available yet" })).toContainText("What we earn");
  await fitsTheScreen(page);
  // The scenario is still there after a look at Live data.
  const free = page.getByRole("textbox", { name: "Free users", exact: true });
  await page.getByRole("button", { name: "Simulator", exact: true }).click();
  await expect(free).toHaveValue("5,000");
  await expect(page).toHaveURL(/\?free=5000$/);
  await page.getByRole("button", { name: "Start from today's numbers" }).click();
  await expect(free).toHaveValue("412");
  await expect(page.getByRole("textbox", { name: "Photos of a free user" })).toHaveValue("34");
  await page.goto("/revenue-costs?view=live");
  await page.getByRole("button", { name: "Try changes in the simulator" }).click();
  await expect(free).toHaveValue("412");
  await expect(page.getByRole("region", { name: "Results" })).toContainText("Monthly deficit");
});

for (const [status, words] of [
  [404, "Users and photos aren't available yet"],
  [502, "Users and photos couldn't be loaded"],
] as const)
  test(`live data still shows what we pay when the counts answer ${status}`, async ({ signedIn: page }) => {
    await page.route("**/api/usage", (route) => route.fulfill({ status, json: {} }));
    await page.goto("/revenue-costs?view=live");
    await expect(page.getByText(words)).toBeVisible();
    await expect(page.getByRole("region", { name: "Where does the money go?" })).toContainText("Contabo");
    await expect(page.getByRole("button", { name: "Try changes in the simulator" })).toBeDisabled();
  });
