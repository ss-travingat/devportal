/** Terms and privacy: every version, its saved text, and what is left to sort out. */
import { backend, expect, fitsTheScreen, test } from "./helpers";

test("shows every version, and what is left to sort out", async ({ signedIn: page }) => {
  await page.goto("/policies");
  const open = page.getByRole("region", { name: "To sort out" });
  // The stand-in's Terms page is public and its Privacy policy asks for a password; one link has no PDF behind it.
  await expect(open.getByRole("listitem")).toHaveText([/^The Privacy policy isn't public/, /^Privacy policy, 30 Dec 2026: the text isn't saved/, /^Existing members aren't asked to agree yet/]);

  const terms = page.getByRole("region", { name: "Terms of service" });
  await expect(terms.getByRole("heading", { level: 3 })).toHaveText(["1 Jan 2027", "30 Dec 2026"]);
  await expect(terms).toContainText("Small change");
  await expect(terms).toContainText("1 person agreed to this version");
  await expect(terms.getByRole("link", { name: "Read the saved text" }).last()).toHaveAttribute("href", /\/legal\/terms-2026-12-30\.pdf$/);
  const privacy = page.getByRole("region", { name: "Privacy policy" });
  await expect(privacy).toContainText("Text not saved");
  await expect(privacy.getByRole("link", { name: "Read the saved text" })).toHaveCount(0);
  await fitsTheScreen(page);

  await page.getByRole("link", { name: "Versions and the change log" }).click();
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
  await expect(page.getByRole("region", { name: "Terms of service" })).toBeVisible();
});
