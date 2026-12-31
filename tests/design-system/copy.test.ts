/** src/design-system/ is a copy of the design-system repo. Changes belong there, never here. */
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import manifest from "@/design-system/manifest.json";

const dir = join(import.meta.dirname, "../../src/design-system");
const WRITTEN_BY_SCRIPT = ["index.ts", "manifest.json", "theme.scoped.css"];

describe("the design system copy", () => {
  it("has exactly the files that were copied", () => {
    const files = readdirSync(dir, { recursive: true })
      .map((file) => String(file).replaceAll("\\", "/"))
      .filter((file) => statSync(join(dir, file)).isFile() && !file.endsWith(".DS_Store"));
    expect(files.filter((file) => !WRITTEN_BY_SCRIPT.includes(file)).sort()).toEqual(Object.keys(manifest.files).sort());
  });

  it.each(Object.entries(manifest.files))("%s is unchanged", (file, hash) => {
    expect(createHash("sha256").update(readFileSync(join(dir, file))).digest("hex")).toBe(hash);
  });
});
