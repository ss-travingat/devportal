// @vitest-environment node
/** The sign-in cookie: production's name and behaviour stay as they are, and a local copy on the dev backend uses dev's. */
import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";

const DEV = "https://dev-api.travingat.com";
const PRODUCTION = "https://api.travingat.com";

/** BACKEND_URL is read when the file loads, so each test loads it again. */
async function proxyOn(backend: string, answer: { authenticated: boolean }) {
  vi.resetModules();
  vi.stubEnv("BACKEND_URL", backend);
  const fetch = vi.fn(async () => Response.json(answer));
  vi.stubGlobal("fetch", fetch);
  const { proxy } = await import("@/proxy");
  const open = (path: string, cookie = "") => proxy(new NextRequest(`https://devportal.travingat.com${path}`, { headers: { cookie } }));
  return { open, fetch };
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("the sign-in check", () => {
  it.each([
    [PRODUCTION, "admin_session"],
    [DEV, "admin_session_dev"],
    [`${DEV}/`, "admin_session_dev"],
  ])("on %s asks with %s", async (backend, name) => {
    const { open, fetch } = await proxyOn(backend, { authenticated: true });
    const response = await open("/media-engine", "admin_session=live; admin_session_dev=test");
    expect(response.headers.get("location")).toBeNull();
    expect(fetch).toHaveBeenCalledWith(
      expect.stringContaining("/api/admin/session"),
      expect.objectContaining({ headers: { Cookie: `${name}=${name === "admin_session" ? "live" : "test"}` } }),
    );
  });

  it("never lets production's cookie in on dev", async () => {
    const { open, fetch } = await proxyOn(DEV, { authenticated: true });
    const response = await open("/media-engine?tab=bin", "admin_session=live");
    expect(new URL(response.headers.get("location")!).search).toBe("?next=%2Fmedia-engine%3Ftab%3Dbin");
    expect(fetch).not.toHaveBeenCalled();
  });

  it("refuses a cookie the backend refuses, on pages and on the API", async () => {
    const { open } = await proxyOn(PRODUCTION, { authenticated: false });
    expect((await open("/", "admin_session=old")).headers.get("location")).toContain("/login");
    expect((await open("/api/docs", "admin_session=old")).status).toBe(401);
  });
});

describe("signing out", () => {
  const gone = "Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax; HttpOnly";

  it("clears production's cookie on every travingat.com site", async () => {
    const { open } = await proxyOn(PRODUCTION, { authenticated: true });
    expect((await open("/logout")).headers.getSetCookie()).toEqual([
      `admin_session=; Path=/; Domain=.travingat.com; ${gone}; Secure`,
      `admin_session=; Path=/; ${gone}`,
    ]);
  });

  it("leaves production's cookie alone on dev", async () => {
    const { open } = await proxyOn(DEV, { authenticated: true });
    expect((await open("/logout")).headers.getSetCookie()).toEqual([`admin_session_dev=; Path=/; ${gone}`]);
  });
});
