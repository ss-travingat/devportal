/** Every delete, both ways: Cancel sends nothing and says nothing; confirming sends exactly one request. */
import type { Page } from "@playwright/test";
import { backend, expect, test } from "./helpers";

const question = (page: Page, name: RegExp) => page.getByRole("dialog", { name });
const menu = async (page: Page, of: string | RegExp, item: string) => {
  await page.getByRole("button", { name: of }).first().click();
  await page.getByRole("menuitem", { name: item, exact: true }).click();
};
/** Presses, cancels, checks that nothing was sent, then presses again and agrees. */
async function bothWays(page: Page, press: () => Promise<void>, name: RegExp, confirm: string, call: RegExp) {
  await press();
  await question(page, name).getByRole("button", { name: "Cancel" }).click();
  await expect(question(page, name)).toBeHidden();
  expect(await backend.calls()).toEqual([]);
  await press();
  await question(page, name).getByRole("button", { name: confirm }).click();
  await expect(question(page, name)).toBeHidden();
  const calls = await backend.calls();
  expect(calls[0]).toMatch(call);
  expect(calls).toHaveLength(1);
}

test("jobs: one, and all failed ones", async ({ signedIn: page }) => {
  await page.goto("/media-engine");
  await bothWays(page, () => menu(page, "Actions for santorini.jpg", "Delete job"), /Delete this job from production\?/, "Delete job", /^DELETE \/api\/media\/queue\/3f9c1a2b/);
  await expect(page.getByText("The job was deleted")).toBeVisible();
  await bothWays(page, () => menu(page, "Queue actions", "Delete all failed jobs"), /Delete all failed jobs on production\?/, "Delete failed jobs", /^POST .*purge-failed/);
  await expect(page.getByText("14 failed jobs and 2 unfinished files deleted")).toBeVisible();
});

test("a file in the library, from its menu and from its details", async ({ signedIn: page }) => {
  await page.goto("/media-engine?tab=library");
  await bothWays(page, () => menu(page, "Actions for kyoto-temple-morning.jpg", "Move to recycle bin"), /Move kyoto-temple-morning.jpg to the recycle bin\?/, "Move to bin", /^DELETE \/api\/media\/m0/);
  await expect(page.getByText("is in the recycle bin")).toBeVisible();
  const fromPanel = async () => {
    await page.getByRole("button", { name: "ladakh-road.png", exact: true }).first().click();
    await page.getByRole("dialog", { name: "ladakh-road.png" }).getByRole("button", { name: "Move to bin" }).click();
  };
  await bothWays(page, fromPanel, /Move ladakh-road.png/, "Move to bin", /^DELETE \/api\/media\/m2/);
});

test("the recycle bin: its pages, one file, and all of it", async ({ signedIn: page }) => {
  await page.goto("/media-engine?tab=bin&page=2");
  // The last file of the last page: there is no page 2 any more.
  await expect(page.getByText("21–21 of 21")).toBeVisible();
  await bothWays(page, () => menu(page, "Actions for bin-20.jpg", "Delete for good"), /Delete bin-20.jpg for good\?/, "Delete for good", /^DELETE \/api\/media\/r20\/hard_delete/);
  await expect(page.getByText("bin-20.jpg was deleted")).toBeVisible();
  await expect(page.getByRole("button", { name: "bin-0.jpg", exact: true })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Pages" })).toHaveCount(0);

  await menu(page, "Actions for bin-3.jpg", "Restore");
  await expect(page.getByText("bin-3.jpg is back in the library")).toBeVisible();
  expect(await backend.calls()).toEqual([expect.stringMatching(/^POST \/api\/media\/r3\/restore/)]);

  await bothWays(page, () => page.getByRole("button", { name: "Empty recycle bin" }).click(), /Empty the recycle bin on production\?/, "Empty recycle bin", /^DELETE .*empty_recycle_bin/);
  await expect(page.getByText("The recycle bin is empty")).toBeVisible();
});

test("unused files: only the chosen ones that the search shows", async ({ signedIn: page }) => {
  await page.goto("/media-engine?tab=cleanup");
  await page.getByLabel("Choose old-3.avif").check();
  await page.getByLabel("Choose old-5.avif").check();
  await page.getByLabel("Search unused files").fill("old-5");
  await expect(page.getByLabel("Choose old-3.avif")).toHaveCount(0);
  const press = () => page.getByRole("button", { name: "Delete 1 file", exact: true }).click();
  await press();
  await expect(question(page, /Delete 1 file/)).toContainText("featured/draft/old-5.avif");
  await question(page, /Delete 1 file/).getByRole("button", { name: "Cancel" }).click();
  expect(await backend.calls()).toEqual([]);
  await press();
  await question(page, /Delete 1 file/).getByRole("button", { name: "Delete file" }).click();
  await expect(page.getByText("1 file deleted")).toBeVisible();
  // It scans again by itself, and shows what is left.
  await expect(page.getByText("No file matches this search")).toBeVisible();
  await page.getByRole("button", { name: "Clear search" }).click();
  await expect(page.getByLabel("Choose old-3.avif")).not.toBeChecked();
  await expect(page.getByLabel("Choose all 11 files")).toBeVisible();
  expect(await backend.calls()).toEqual([expect.stringMatching(/^DELETE .*orphans/), expect.stringMatching(/^POST .*orphans/)]);
});

test("when it fails, the question stays and says why", async ({ signedIn: page }) => {
  await page.goto("/media-engine?tab=bin");
  await page.getByRole("button", { name: "Empty recycle bin" }).click();
  const asked = question(page, /Empty the recycle bin/);
  await backend.down();
  await asked.getByRole("button", { name: "Empty recycle bin" }).click();
  await expect(asked.getByRole("alert")).toBeVisible();
  await backend.up();
  await asked.getByRole("button", { name: "Empty recycle bin" }).click();
  await expect(page.getByText("The recycle bin is empty")).toBeVisible();
});
