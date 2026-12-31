/** The parts in a real browser: what the unit tests can't see, such as focus, dragging and what fits on the screen. */
import { expect, fitsTheScreen, test } from "./helpers";

test.beforeEach(async ({ signedIn: page }) => {
  await page.goto("/ui-parts");
  await expect(page.getByRole("heading", { name: "Devportal parts" })).toBeVisible();
});

test("fits the screen and uses the design system's font and code font", async ({ signedIn: page }) => {
  await fitsTheScreen(page);
  const font = (selector: string) => page.locator(selector).first().evaluate((element) => getComputedStyle(element).fontFamily);
  expect(await font(".ds h1")).toMatch(/^"?interDisplay/i);
  expect(await font(".ds pre code")).toMatch(/geist mono/i);
  expect(await page.evaluate(async () => (await document.fonts.ready) && [...document.fonts].some((f) => /^"?inter/i.test(f.family) && f.status === "loaded"))).toBe(true);
});

test("a dialog holds the keyboard, closes with Escape and gives focus back", async ({ signedIn: page, browserName }) => {
  const opener = page.getByRole("button", { name: "Delete", exact: true });
  await opener.click();
  const dialog = page.getByRole("dialog", { name: "Delete this file for good?" });
  await expect(dialog).toBeVisible();
  const box = (await dialog.boundingBox())!;
  const screen = page.viewportSize()!;
  // In the middle, or on phones a sheet along the bottom.
  if (screen.width > 768) expect(Math.abs(box.x + box.width / 2 - screen.width / 2)).toBeLessThan(10);
  for (let i = 0; i < 6; i++) await page.keyboard.press("Tab");
  expect(await page.evaluate(() => !document.activeElement || document.activeElement === document.body || !!document.activeElement.closest("dialog"))).toBe(true);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  // Safari never focuses a button that is pressed, so there is nothing to give back.
  if (browserName !== "webkit") await expect(opener).toBeFocused();
});

test("a row's panel opens, and a dialog opens above it", async ({ signedIn: page }) => {
  await page.getByRole("button", { name: "ladakh-road.png", exact: true }).click();
  const panel = page.getByRole("dialog", { name: "ladakh-road.png" });
  await expect(panel).toBeVisible();
  await panel.getByRole("button", { name: "Move to recycle bin" }).click();
  await page.getByRole("button", { name: "Delete file" }).click();
  await expect(page.getByText("File deleted")).toBeVisible();
  await expect(panel).toBeVisible();
});

test("uploading shows how far it is", async ({ signedIn: page }) => {
  await page.getByLabel("Drop photos here, or choose them").setInputFiles({ name: "goa.jpg", mimeType: "image/jpeg", buffer: Buffer.from("x") });
  await expect(page.getByRole("progressbar")).toBeVisible();
  await expect(page.getByText("goa.jpg uploaded")).toBeVisible();
});

test("a diagram can be dragged, zoomed and opened over the whole screen", async ({ signedIn: page }) => {
  const drawing = () => page.getByText("Worker", { exact: true });
  await drawing().scrollIntoViewIfNeeded();
  const before = (await drawing().boundingBox())!;
  const canvas = (await page.getByRole("group", { name: /How a photo is processed/ }).boundingBox())!;
  const [x, y] = [canvas.x + canvas.width / 2, canvas.y + canvas.height - 40];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 60, y - 30, { steps: 4 });
  await page.mouse.up();
  await expect.poll(async () => Math.round((await drawing().boundingBox())!.x - before.x)).toBe(-60);
  await page.getByRole("button", { name: "Reset the view" }).click();
  await expect.poll(async () => Math.round((await drawing().boundingBox())!.x - before.x)).toBe(0);

  await page.getByRole("button", { name: "Full screen" }).click();
  const full = (await page.getByRole("dialog", { name: "How a photo is processed" }).boundingBox())!;
  expect(full.width).toBe(await page.evaluate(() => document.documentElement.clientWidth));
  expect(full.height).toBeGreaterThanOrEqual(page.viewportSize()!.height - 1);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Full screen" })).toBeFocused();
});

test("the contents list leads to the heading", async ({ signedIn: page }) => {
  await page.getByRole("navigation", { name: "On this page" }).getByRole("link", { name: "Check the queue" }).click();
  await expect(page.getByRole("heading", { name: "Check the queue" })).toBeInViewport();
});
