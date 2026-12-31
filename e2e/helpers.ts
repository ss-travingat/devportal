import { test as base, expect, type Page } from "@playwright/test";
import { BACKEND } from "../playwright.config";

const ask = (path: string) => fetch(`${BACKEND}${path}`).then((response) => response.json());

export const backend = {
  reset: () => ask("/__reset"),
  down: () => ask("/__down"),
  up: () => ask("/__up"),
  /** The changes it was asked for since the last time, such as "DELETE /api/media/m1/". */
  calls: (): Promise<string[]> => ask("/__calls"),
};

/** A page that is signed in, on a fresh stand-in backend. A crash in the page fails the test. */
export const test = base.extend<{ signedIn: Page }>({
  signedIn: async ({ page, baseURL }, run) => {
    await backend.reset();
    await page.context().addCookies([{ name: "admin_session", value: "signed-in", url: baseURL! }]);
    const crashes: string[] = [];
    page.on("pageerror", (error) => crashes.push(error.message));
    await run(page);
    expect(crashes).toEqual([]);
  },
});

export { expect };

/** Presses something that asks first, answers it, and gives back the question. */
export async function answer(page: Page, press: () => Promise<void>, yes: boolean): Promise<string> {
  let question = "";
  page.once("dialog", async (dialog) => {
    question = dialog.message();
    await (yes ? dialog.accept() : dialog.dismiss());
  });
  await press();
  await expect.poll(() => question).not.toBe("");
  return question;
}

export const fitsTheScreen = (page: Page) =>
  expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), "no sideways scrolling").toBe(true);
