import { expect, test } from "./helpers";

test("signing in with a code leads back to the page that was asked for", async ({ page }) => {
  await page.goto("/changelog?tab=unreleased");
  await expect(page).toHaveURL(/\/login\?next=/);
  const email = page.getByRole("textbox").first();
  // Again until it answers: what is typed before the page's code has started is lost.
  await expect(async () => {
    await email.fill("someone@example.com");
    await email.press("Enter");
    await expect(page.getByText(/@travingat\.com email/)).toBeVisible({ timeout: 1000 });
  }).toPass();
  await email.fill("admin@travingat.com");
  await email.press("Enter");

  const boxes = page.getByRole("textbox", { name: /^Digit/ });
  await expect(boxes).toHaveCount(6);
  await boxes.first().click();
  await page.keyboard.type("999999");
  await expect(page.getByText("That code is not right.")).toBeVisible();
  await boxes.first().click();
  await page.keyboard.type("123456");
  await expect(page).toHaveURL(/\/changelog\?tab=unreleased$/);
});

test("signing out leads to the login page and ends the sign-in", async ({ signedIn: page, isMobile }) => {
  await page.goto("/");
  if (isMobile) await page.getByRole("button", { name: "Open menu" }).click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/login/);
  await page.goto("/changelog");
  await expect(page).toHaveURL(/\/login\?next=%2Fchangelog/);
});

test("a sign-in that has ended leads to the login page", async ({ page, baseURL }) => {
  await page.context().addCookies([{ name: "admin_session", value: "expired", url: baseURL! }]);
  await page.goto("/media-engine");
  await expect(page).toHaveURL(/\/login\?next=%2Fmedia-engine/);
  expect((await page.request.get("/api/media-engine/stats")).status()).toBe(401);
});
