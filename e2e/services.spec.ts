/** Services: finding, opening, adding, changing and deleting one. */
import { backend, expect, fitsTheScreen, test } from "./helpers";

test.beforeEach(async ({ signedIn: page }) => {
  await page.goto("/service-payments");
  await expect(page.getByText("5 services")).toBeVisible();
});

test("search, filters and groups are kept in the address", async ({ signedIn: page }) => {
  await page.getByLabel("Search services").pressSequentially("server");
  await expect(page.getByText("1 of 5 services")).toBeVisible();
  await expect(page.getByRole("button", { name: /^Contabo/ })).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Search services")).toHaveValue("server");
  await page.getByRole("button", { name: "Clear filters" }).click();
  await page.getByRole("combobox", { name: "Status" }).selectOption("Trial");
  await expect(page.getByText("1 of 5 services")).toBeVisible();
  await page.getByRole("button", { name: "Clear filters" }).click();
  // A closed group stays closed.
  await page.getByRole("button", { name: /^Infrastructure/ }).click();
  await expect(page.getByRole("button", { name: /^Contabo/ })).toBeHidden();
  await page.reload();
  await expect(page.getByRole("button", { name: /^Vercel/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Contabo/ })).toBeHidden();
  await page.getByText("Group by tag").click();
  await expect(page.getByRole("table")).toHaveCount(1);
  await expect(page.getByRole("button", { name: /^Contabo/ })).toBeVisible();
});

test("a link opens one service with its costs", async ({ signedIn: page }) => {
  await page.goto("/service-payments?service=s4");
  const panel = page.getByRole("dialog", { name: "Sentry" });
  await expect(panel.getByRole("row", { name: /Errors 61,204.5 events \$3.42/ })).toBeVisible();
  await fitsTheScreen(page);
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();
  await expect(page).toHaveURL(/\/service-payments$/);
});

test("adding and changing a service", async ({ signedIn: page }) => {
  await page.getByRole("button", { name: "Add service" }).click();
  const form = page.getByRole("dialog", { name: "Add a service" });
  await form.getByLabel("Service name").fill("Refused");
  await form.getByLabel("What it is for").fill("Code review");
  await form.getByLabel("Amount").fill("20");
  await form.getByLabel("Next billing date").fill("2027-02-01");
  await form.getByRole("button", { name: "Add service" }).click();
  // Refused by the backend: everything typed is still there.
  await expect(form.getByText("There is a service with this name already.").first()).toBeVisible();
  await expect(form.getByLabel("Amount")).toHaveValue("20");
  await form.getByLabel("Service name").fill("Linear");
  await form.getByRole("button", { name: "Add service" }).click();
  await expect(page.getByText("Linear was added")).toBeVisible();
  await expect(page.getByText("6 services")).toBeVisible();

  await page.getByRole("button", { name: "Actions for Linear" }).click();
  await page.getByRole("menuitem", { name: "Edit" }).click();
  await page.getByRole("dialog", { name: "Edit Linear" }).getByLabel("Amount").fill("32.5");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Linear was saved")).toBeVisible();
  await expect(page.getByRole("row", { name: /Linear.*\$32\.50/ })).toBeVisible();
  expect(await backend.calls()).toEqual(["POST /api/internal/devportal/service-payments", "POST /api/internal/devportal/service-payments", "PUT /api/internal/devportal/service-payments/s9"]);
});

test("deleting asks first; Cancel sends nothing", async ({ signedIn: page }) => {
  const ask = async () => {
    await page.getByRole("button", { name: "Actions for Contabo" }).click();
    await page.getByRole("menuitem", { name: "Delete" }).click();
    return page.getByRole("dialog", { name: "Delete Contabo?" });
  };
  await (await ask()).getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("button", { name: /^Contabo/ })).toBeVisible();
  expect(await backend.calls()).toEqual([]);

  // It fails: the question stays, with the reason.
  await backend.down();
  const question = await ask();
  await question.getByRole("button", { name: "Delete service" }).click();
  await expect(question.getByRole("alert")).toBeVisible();
  await backend.up();
  await question.getByRole("button", { name: "Delete service" }).click();
  await expect(page.getByText("Contabo was deleted")).toBeVisible();
  await expect(page.getByRole("button", { name: /^Contabo/ })).toHaveCount(0);
  expect(await backend.calls()).toEqual(["DELETE /api/internal/devportal/service-payments/s2"]);
});
