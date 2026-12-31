import { expect, it } from "vitest";
import { safeNext } from "@/lib/safe-next";

it.each(["/", "/media-engine?tab=bin#top", "/tech-docs/Runbook", "/a//b"])("keeps %s", (next) => expect(safeNext(next)).toBe(next));

// Everything a browser would read as another site, or as code.
it.each([null, "", "changelog", "//evil.com", "/\\evil.com", "/\t/evil.com", "/\n\\evil.com", "/.//evil.com", "/x/..//evil.com", "https://evil.com", "javascript:alert(1)"])(
  "refuses %j",
  (next) => {
    expect(safeNext(next)).toBe("/");
  },
);
