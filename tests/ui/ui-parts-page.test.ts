import { afterEach, expect, it, vi } from "vitest";
import UiPartsPage from "@/app/ui-parts/page";

afterEach(() => vi.unstubAllEnvs());

it("the parts page exists only on your own computer", () => {
  vi.stubEnv("NODE_ENV", "production");
  expect(() => UiPartsPage()).toThrow(/NEXT_HTTP_ERROR_FALLBACK;404/);
  vi.stubEnv("NODE_ENV", "development");
  expect(UiPartsPage()).toBeTruthy();
});
