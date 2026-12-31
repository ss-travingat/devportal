/** Media engine: finding files, their details, and the actions that change many at once. Deletes are in deletes.spec.ts. */
import { backend, expect, fitsTheScreen, test } from "./helpers";

test("tabs, search and filters are kept in the address", async ({ signedIn: page }) => {
  await page.goto("/media-engine");
  await expect(page.getByText("96 jobs")).toBeVisible();
  await page.getByLabel("Search the queue").pressSequentially("santorini");
  await expect(page.getByText("2 jobs", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Search the queue")).toHaveValue("santorini");
  await page.getByRole("combobox", { name: "Status" }).selectOption("SUCCESS");
  await expect(page.getByText("No job matches these filters")).toBeVisible();
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(page.getByText("96 jobs")).toBeVisible();
  for (const [tab, shows] of [["Library", "96 files"], ["Recycle bin", /21 files/], ["Storage cleanup", /Scanned 1 Jan 2027/]] as const) {
    await page.getByRole("button", { name: tab, exact: true }).click();
    await expect(page.getByText(shows).first()).toBeVisible();
    await fitsTheScreen(page);
  }
  await page.reload();
  await expect(page.getByLabel("Search unused files")).toBeVisible();
});

test("one file: its versions, its log, and trying again", async ({ signedIn: page }) => {
  await page.goto("/media-engine?status=FAILURE");
  await page.getByRole("button", { name: /^santorini\.jpg/ }).click();
  const panel = page.getByRole("dialog", { name: "santorini.jpg" });
  await expect(panel.getByRole("region", { name: "What went wrong" })).toContainText("HeadObject: 404 Not Found");
  await expect(panel.getByRole("list", { name: "Log of Photo" })).toContainText("Job started");
  await panel.getByRole("button", { name: "Try again" }).click();
  await expect(panel.getByText("The job is in the queue again.")).toBeVisible();
  expect(await backend.calls()).toEqual([expect.stringMatching(/^POST \/api\/media\/queue\/.*\/retry/)]);
  await fitsTheScreen(page);

  await page.goto("/media-engine?tab=library&file=m2");
  const other = page.getByRole("dialog", { name: "ladakh-road.png" });
  await expect(other.getByRole("img", { name: "Optimised version" })).toBeVisible();
  await other.getByRole("button", { name: "Original" }).click();
  await expect(other.getByRole("img", { name: "Original version" })).toBeVisible();
  await expect(other.getByText("4032 x 3024")).toBeVisible();
  await other.getByRole("link", { name: "Open on its own page" }).click();
  await expect(page).toHaveURL(/\/media-engine\/m2$/);
  await expect(page.getByRole("heading", { name: "ladakh-road.png" })).toBeVisible();
  await page.getByRole("button", { name: "Process again" }).click();
  await expect(page.getByText("The file is in the queue.")).toBeVisible();
  expect(await backend.calls()).toEqual([expect.stringMatching(/^POST \/api\/media\/m2\/reprocess/)]);
});

test("actions on many files say what they do and name the server first", async ({ signedIn: page }) => {
  await page.goto("/media-engine");
  await expect(page.getByText("Production server.", { exact: true })).toBeVisible();
  // Changing the server reloads the page; every question names the new one.
  await page.getByRole("radio", { name: "Dev" }).click();
  await expect(page.getByText("Dev server.", { exact: true })).toBeVisible();
  for (const [item, confirm, says, call] of [
    ["Try all failed jobs again", "Try again", "14 jobs will be tried again", "retry-all"],
    ["Fix stuck jobs", "Fix stuck jobs", "1 job marked as done, 2 as failed", "reconcile-stale"],
    ["Optimise older files", "Start", "Looking for files to optimise", "scan-unoptimized"],
    ["Make missing thumbnails", "Start", "Looking for photos without a thumbnail", "scan-missing-thumbnails"],
  ]) {
    await page.getByRole("button", { name: "Queue actions" }).click();
    await page.getByRole("menuitem", { name: item }).click();
    const asked = page.getByRole("dialog", { name: /on the dev server\?/ });
    expect(await backend.calls()).toEqual([]);
    await asked.getByRole("button", { name: confirm }).click();
    await expect(page.getByText(says)).toBeVisible();
    expect(await backend.calls()).toEqual([expect.stringContaining(call)]);
  }
});

test("a test upload takes photos and videos only", async ({ signedIn: page }) => {
  await page.goto("/media-engine");
  await page.getByRole("button", { name: "Test upload" }).click();
  const form = page.getByRole("dialog", { name: "Test upload" });
  await expect(form).toContainText("on production");
  await form.getByRole("button", { name: "Upload", exact: true }).click();
  await expect(form.getByRole("alert")).toContainText("Choose a photo or a video first");
  await form.locator("input[type=file]").setInputFiles({ name: "notes.pdf", mimeType: "application/pdf", buffer: Buffer.from("x") });
  await expect(form.getByRole("alert")).toContainText("notes.pdf is not a photo or a video");
  expect(await backend.calls()).toEqual([]);

  await page.route("**/stored-here", (route) => route.fulfill({ status: 200 }));
  const asked: unknown[] = [];
  await page.route("**/api/media-engine/test-upload", (route) => {
    asked.push(route.request().postDataJSON());
    return route.fulfill({ json: { uploadUrl: "/stored-here", key: "uploads/a.jpg" } });
  });
  await form.locator("input[type=file]").setInputFiles({ name: "a.jpg", mimeType: "image/jpeg", buffer: Buffer.from("x") });
  await form.getByText("Make the 144 thumbnail").click();
  await form.getByRole("button", { name: "Upload", exact: true }).click();
  await expect(page.getByText("The test file is in the queue")).toBeVisible();
  expect(asked).toEqual([
    { step: "presign", contentType: "image/jpeg", size: 1 },
    { step: "process", key: "uploads/a.jpg", mediaType: "IMAGE", thumbnails: [720] },
  ]);
});
