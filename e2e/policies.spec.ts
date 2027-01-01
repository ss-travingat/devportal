/** Terms and privacy: every version, its saved text, and the next steps. */
import { backend, expect, fitsTheScreen, test } from "./helpers";

test("shows one document at a time, and the next steps", async ({ signedIn: page }) => {
  await page.goto("/policies");
  const terms = page.getByRole("table", { name: "Terms of service" });
  const rows = terms.getByRole("row").filter({ has: page.getByRole("cell") });
  await expect(rows).toHaveCount(2);
  await expect(rows.first()).toContainText("1 Jan 2027");
  await expect(rows.first()).toContainText("Clearer words about photos.");
  await expect(rows.last()).toContainText("First version");
  await expect(rows.last()).toContainText("24");
  await expect(rows.last().getByRole("link", { name: "Read" })).toHaveAttribute("href", /\/legal\/terms-2026-12-30\.pdf$/);
  // The stand-in's Terms page is public and its Privacy policy asks for a password; one link has no PDF behind it.
  await expect(page.getByRole("region", { name: "Next steps" }).getByRole("listitem")).toHaveText([/PDF.*2 of 3 saved$/, /public.*1 of 2 public$/, /agree.*Off$/]);
  await fitsTheScreen(page);

  await page.getByRole("button", { name: "Privacy policy" }).click();
  await expect(terms).toHaveCount(0);
  const privacy = page.getByRole("table", { name: "Privacy policy" });
  await expect(privacy).toContainText("Not saved");
  await expect(privacy.getByRole("link")).toHaveCount(0);
  await page.reload(); // the tab is in the address
  await expect(privacy).toBeVisible();
  await fitsTheScreen(page);

  await page.getByRole("link", { name: "How to do these" }).click();
  await expect(page.getByRole("heading", { name: "Versions and the change log" })).toBeInViewport();
});

test("says so when the server doesn't have the versions yet", async ({ signedIn: page }) => {
  await page.route("**/api/policies", (route) => route.fulfill({ status: 404, json: {} }));
  await page.goto("/policies");
  await expect(page.getByText("The versions show here after the next backend release on production.")).toBeVisible();
});

test("offers another try when the backend is down", async ({ signedIn: page, isMobile }) => {
  test.skip(isMobile, "the same code");
  await backend.down();
  await page.goto("/policies");
  await expect(page.getByText("The versions couldn't be loaded")).toBeVisible();
  await backend.up();
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("table", { name: "Terms of service" })).toBeVisible();
});
