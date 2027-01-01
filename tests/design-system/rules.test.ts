/**
 * The rules every screen follows (docs/design-system-revamp.md): theme colours only, no emojis or text symbols
 * as icons, no browser pop-ups. Add new folders here.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const SCREENS = [
  "src/components/ui",
  "src/components/shell",
  "src/components/docs",
  "src/components/changelog",
  "src/components/services",
  "src/components/simulator",
  "src/app/revenue-costs",
  "src/components/media-engine",
  "src/app/media-engine",
  "src/lib/use-server.ts",
  "src/components/uploads",
  "src/components/moderation",
  "src/components/policies",
  "src/app/policies",
  "src/components/framer/ComponentPreview.tsx",
  "src/components/framer/preview.module.css",
  "src/app/media-portal",
  "src/app/media-moderation",
  "src/app/framer-components",
  "src/app/service-payments",
  "src/app/tech-docs",
  "src/app/changelog",
  "src/app/ui-parts",
  "src/app/login",
  "src/app/layout.tsx",
  "src/app/globals.css",
  "src/app/page.tsx",
  "src/app/HomeView.tsx",
  "src/app/useHome.ts",
  "src/app/home.module.css",
  "src/app/not-found.tsx",
  "src/app/error.tsx",
  "src/app/global-error.tsx",
  "src/app/global-error.module.css",
];

const RULES: [string, RegExp][] = [
  ["a typed colour (use a theme variable)", /#[0-9a-f]{3,8}\b(?!["'`]?\s*\))|\b(?:rgba?|hsla?)\(/i],
  [
    "a Tailwind colour or a see-through white (use a theme variable)",
    /\b(?:bg|text|border|ring|from|to|via)-(?:white|black|red|green|blue|amber|emerald|purple|violet|indigo|zinc|neutral|gray|slate|yellow|orange|pink|cyan|sky|rose|teal)(?:-\d+)?(?:\/\d+)?\b/,
  ],
  ["an emoji or a symbol used as an icon", /\p{Extended_Pictographic}|[←-⇿✀-➿■-◿×]/u],
  ["a browser pop-up (use ConfirmDialog or a toast)", /(?<![\w.])(?:window\.)?(?:alert|confirm|prompt)\(/],
];

const root = join(import.meta.dirname, "../..");
const files = SCREENS.flatMap((path) =>
  statSync(join(root, path)).isFile()
    ? [path]
    : readdirSync(join(root, path), { recursive: true })
        .map((file) => `${path}/${file}`)
        .filter((file) => /\.(tsx?|css)$/.test(file)),
);

describe("every screen", () => {
  it.each(files)("%s follows the rules", (file) => {
    const problems = readFileSync(join(root, file), "utf8")
      .split("\n")
      .flatMap((line, i) => RULES.filter(([, rule]) => rule.test(line)).map(([what]) => `line ${i + 1}: ${what}`));
    expect(problems).toEqual([]);
  });
});
