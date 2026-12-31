import { defineConfig, devices } from "@playwright/test";

// Ports of their own, never reused: a server you have running may be connected to production.
const PORT = Number(process.env.E2E_PORT || 3110);
const BACKEND_PORT = PORT + 1;
export const BACKEND = `http://127.0.0.1:${BACKEND_PORT}`;

export default defineConfig({
  testDir: "./e2e",
  // One at a time: they share the stand-in backend, and some of them switch it off.
  workers: 1,
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  // `next dev` builds each page when it is first opened.
  timeout: 60_000,
  expect: { timeout: 15_000 },
  use: {
    baseURL: `http://localhost:${PORT}`,
    timezoneId: "UTC",
    locale: "en-US",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    // What can be deleted is the same code on phones, so only the pages and parts run there.
    { name: "phone", use: { ...devices["iPhone 14"] }, testIgnore: /deletes|backend-down/ },
  ],
  webServer: [
    { command: `node e2e/stand-in-backend.mjs ${BACKEND_PORT}`, url: `${BACKEND}/__calls`, reuseExistingServer: false },
    {
      command: `bunx next dev -p ${PORT}`,
      url: `http://localhost:${PORT}/login`,
      reuseExistingServer: false,
      timeout: 120_000,
      // Every address and token of a real server is replaced, so nothing in .env can be used by a test.
      env: {
        BACKEND_URL: BACKEND,
        DEVPORTAL_API_TOKEN: "test",
        DEV_BACKEND_URL: BACKEND,
        DEV_DEVPORTAL_API_TOKEN: "test",
        ADMIN_SESSION_COOKIE: "admin_session",
      },
    },
  ],
});
