/** Every delete, both ways: Cancel sends nothing and says nothing; confirming sends exactly one request. */
import { answer, backend, expect, test } from "./helpers";

test.beforeEach(async ({ signedIn: page }) => {
  await page.goto("/media-engine");
  await expect(page.getByText("kyoto-temple-morning.jpg").first()).toBeVisible();
});

test("failed jobs", async ({ signedIn: page }) => {
  const press = () => page.getByRole("button", { name: "Delete All Failed" }).click();
  expect(await answer(page, press, false)).toContain("PRODUCTION");
  await expect(page.getByText(/^Deleted \d+/)).toHaveCount(0);
  expect(await backend.calls()).toEqual([]);

  await answer(page, press, true);
  await expect(page.getByText("Deleted 14 failed jobs")).toBeVisible();
  expect(await backend.calls()).toHaveLength(1);
});

test("a file in the library", async ({ signedIn: page }) => {
  await page.getByRole("button", { name: "Media Library" }).first().click();
  const bin = page.getByTitle("Move to Recycle Bin").first();
  await bin.waitFor({ state: "attached" });
  const press = () => bin.click({ force: true });
  expect(await answer(page, press, false)).toContain("kyoto-temple-morning.jpg");
  await expect(page.getByText("moved to recycle bin")).toHaveCount(0);
  expect(await backend.calls()).toEqual([]);

  await answer(page, press, true);
  await expect(page.getByText("moved to recycle bin")).toBeVisible();
  const calls = await backend.calls();
  expect(calls).toHaveLength(1);
  expect(calls[0]).toMatch(/^DELETE /);
});

test("the recycle bin: its pages, one file, and all of it", async ({ signedIn: page }) => {
  await page.getByRole("button", { name: "Recycle Bin" }).first().click();
  await expect(page.getByText("Page 1 of 2")).toBeVisible();
  const purge = () => page.getByRole("button", { name: "Purge" }).first().click();
  const empty = () => page.getByRole("button", { name: "Empty Recycle Bin" }).click();

  await answer(page, purge, false);
  expect(await answer(page, empty, false)).toContain("21 files");
  await expect(page.getByText(/permanently deleted\.|undefined/)).toHaveCount(0);
  expect(await backend.calls()).toEqual([]);

  // The last file of the last page: there is no page 2 any more.
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.getByText("bin-20.jpg")).toBeVisible();
  await answer(page, purge, true);
  await expect(page.getByText("permanently deleted.")).toBeVisible();
  await expect(page.getByText("Page 1 of 1")).toBeVisible();
  expect(await backend.calls()).toHaveLength(1);

  await answer(page, empty, true);
  await expect(page.getByText("Recycle bin is empty")).toBeVisible();
  expect(await backend.calls()).toHaveLength(1);
});
