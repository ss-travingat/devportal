/** Asset uploads, the report on Photo moderation, and the Framer previews. */
import { backend, expect, fitsTheScreen, test } from "./helpers";

const png = (name: string) => ({ name, mimeType: "image/png", buffer: Buffer.from("x") });

test("the list shows at once, with search, filters and one upload's details", async ({ signedIn: page }) => {
  await page.goto("/media-portal");
  await expect(page.getByRole("button", { name: "All 4" })).toBeVisible();
  await page.getByLabel("Search uploads").pressSequentially("ladakh");
  await expect(page.getByRole("button", { name: /^kyoto/ })).toHaveCount(0);
  await page.getByRole("button", { name: "ladakh-road.png", exact: true }).click();
  const panel = page.getByRole("dialog", { name: "ladakh-road.png" });
  await expect(panel.getByRole("list", { name: "Log of this upload" })).toContainText("Stored in travingat-assets");
  await expect(panel.getByRole("link", { name: "Download" })).toHaveAttribute("href", "/api/media-engine/download?id=u2");
  await fitsTheScreen(page);
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(/\?q=ladakh$/);
});

test("removing asks first, and says that the picture stays", async ({ signedIn: page }) => {
  await page.goto("/media-portal");
  const asked = async () => {
    await page.getByRole("button", { name: "Actions for IMG_2041.HEIC" }).click();
    await page.getByRole("menuitem", { name: "Remove from the list" }).click();
    return page.getByRole("dialog", { name: /Remove IMG_2041.HEIC/ });
  };
  const question = await asked();
  await expect(question).toContainText("stays in storage");
  await expect(question).toContainText("production");
  await question.getByRole("button", { name: "Cancel" }).click();
  expect(await backend.calls()).toEqual([]);
  await (await asked()).getByRole("button", { name: "Remove" }).click();
  await expect(page.getByRole("button", { name: "All 3" })).toBeVisible();
  expect(await backend.calls()).toEqual([expect.stringMatching(/uploads\/u1\/delete$/)]);

  await page.getByRole("button", { name: "Upload actions" }).click();
  await page.getByRole("menuitem", { name: "Remove failed uploads" }).click();
  await page.getByRole("dialog", { name: /Remove failed uploads on production/ }).getByRole("button", { name: "Remove" }).click();
  await expect(page.getByText("1 entry removed")).toBeVisible();
  await expect(page.getByRole("button", { name: "All 2" })).toBeVisible();
});

test("uploading several: one that fails doesn't stop the rest", async ({ signedIn: page }) => {
  await page.goto("/media-portal");
  await expect(page.getByRole("button", { name: "All 4" })).toBeVisible();
  const sent: unknown[] = [];
  await page.route("**/api/media-engine/presign", (route) => {
    const { filename, compress } = route.request().postDataJSON();
    sent.push([filename, compress]);
    return filename === "bad.png" ? route.fulfill({ status: 400, json: { error: "The server said no" } }) : route.fulfill({ json: { upload_id: "u9", presigned_url: "/stored-here", content_type: "image/png" } });
  });
  await page.route("**/stored-here", (route) => route.fulfill({ status: 200 }));
  await page.route("**/api/media-engine/process", (route) => route.fulfill({ json: { id: "u9" } }));
  await page.getByText("Make pictures smaller").click();
  await page.locator("input[type=file]").setInputFiles([png("bad.png"), { name: "notes.pdf", mimeType: "application/pdf", buffer: Buffer.from("x") }, png("good.png")]);
  await expect(page.getByText("The picture was uploaded")).toBeVisible();
  const problems = page.getByRole("alert").filter({ hasText: "2 files weren't uploaded" });
  await expect(problems).toContainText("bad.png: The server said no");
  await expect(problems).toContainText("notes.pdf: it is not a picture");
  expect(sent).toEqual([["bad.png", true], ["good.png", true]]);
});

test("uploads say when the server can't be reached", async ({ signedIn: page }) => {
  await backend.down();
  await page.goto("/media-portal");
  await expect(page.getByText("The uploads couldn't be loaded")).toBeVisible();
  await expect(page.getByText("No uploads yet")).toHaveCount(0);
  await backend.up();
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("button", { name: "All 4" })).toBeVisible();
});

test("the moderation report downloads", async ({ signedIn: page }) => {
  await page.goto("/media-moderation");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download report" }).click();
  expect((await download).suggestedFilename()).toMatch(/\.pdf$/);
});

test("a Framer preview only talks to the chosen server", async ({ signedIn: page }) => {
  const hosts = new Set<string>();
  await page.route(/travingat\.com/, (route) => {
    const { host, pathname } = new URL(route.request().url());
    if (pathname.startsWith("/api")) hosts.add(host);
    return route.abort();
  });
  await page.goto("/framer-components");
  await page.getByRole("link", { name: /^Get Featured/ }).click();
  await expect(page.getByText("anything you send here is real")).toBeVisible();
  await expect(page.getByText("Enter your email")).toBeVisible();
  await page.getByRole("radio", { name: "Dev" }).click();
  await expect(page.getByText("with test data only")).toBeVisible();
  hosts.clear();
  await page.getByRole("button", { name: "Start over" }).click();
  await expect.poll(() => [...hosts]).toEqual(["dev.travingat.com"]);
  await expect(page.getByRole("link", { name: "Download getfeaturedMono.tsx" })).toHaveAttribute("href", "/api/framer-components/get-featured/download");
  await fitsTheScreen(page);
});
