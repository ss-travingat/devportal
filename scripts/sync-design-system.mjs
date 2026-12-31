/**
 * Copies the design system's web primitives and theme into src/design-system/, unchanged.
 *
 *   node scripts/sync-design-system.mjs <path to a clean design-system checkout>
 *
 * The parts are still drafts there, so the @travingat/ui package exports nothing yet. Once they are published, delete
 * src/design-system/ and import from "@travingat/ui/web" instead.
 *
 * Never edit the copied files: tests/design-system/copy.test.ts compares them with manifest.json.
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const source = process.argv[2] && resolve(process.argv[2]);
const target = join(root, "src/design-system");

if (!source || !existsSync(join(source, "theme/theme.css"))) {
  console.error("Use: node scripts/sync-design-system.mjs <path to a design-system checkout>");
  process.exit(1);
}
const git = (...args) => execFileSync("git", ["-C", source, ...args], { encoding: "utf8" }).trim();
if (git("status", "--porcelain")) {
  console.error("That checkout has uncommitted changes. Use a clean one, so the copy matches a commit.");
  process.exit(1);
}

// Same folders as in the source, so the parts' own imports keep working. No mobile code, stories or notes.
const parts = readdirSync(join(source, "drafts/primitives"), { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => d.name)
  .sort();
const files = ["theme/theme.css", "theme/tokens.json"];
for (const part of parts) {
  const dir = `drafts/primitives/${part}`;
  for (const name of readdirSync(join(source, dir))) if (/^[a-z-]+\.ts$/.test(name)) files.push(`${dir}/${name}`);
  for (const name of readdirSync(join(source, dir, "web"))) files.push(`${dir}/web/${name}`);
}

rmSync(target, { recursive: true, force: true });
const hashes = {};
for (const file of files) {
  mkdirSync(dirname(join(target, file)), { recursive: true });
  cpSync(join(source, file), join(target, file));
  hashes[file] = createHash("sha256").update(readFileSync(join(target, file))).digest("hex");
}

const note = "Written by scripts/sync-design-system.mjs. Do not edit.";
writeFileSync(join(target, "manifest.json"), JSON.stringify({ note, commit: git("rev-parse", "HEAD"), files: hashes }, null, 2) + "\n");
writeFileSync(join(target, "index.ts"), `// ${note}\n` + parts.map((p) => `export * from "./drafts/primitives/${p}/web";\n`).join(""));

/*
 * The theme for this app. Some of its names are also Tailwind's (--radius-md is 12px here and 6px there), and declaring
 * those on :root would change every page that is not rebuilt yet, and the public profile preview. So they apply only
 * inside `.ds`. Once every page is rebuilt, theme/theme.css can be loaded as it is.
 */
const declarations = (css) => [...css.matchAll(/^\s*(--[\w-]+):\s*([^;]+);/gm)].map((m) => [m[1], m[2].trim()]);
// Tailwind's list ends with old names it reads but never puts on a page.
const tailwind = readFileSync(join(root, "node_modules/tailwindcss/theme.css"), "utf8").split("/* Deprecated */")[0];
const existing = new Map([
  ...declarations(tailwind),
  ...declarations(readFileSync(join(root, "src/app/globals.css"), "utf8")),
]);
const theme = declarations(readFileSync(join(source, "theme/theme.css"), "utf8"));
const clashes = theme.filter(([name, value]) => existing.has(name) && existing.get(name).toLowerCase() !== value.toLowerCase());
const shared = theme.filter(([name]) => !clashes.some(([clash]) => clash === name));
// A variable that points at another is worked out where it is declared, so the font names are declared in both places.
const scoped = [...clashes, ...theme.filter(([name]) => name.startsWith("--font-family-"))];
const block = (selector, list) => `${selector} {\n${list.map(([n, v]) => `  ${n}: ${v};\n`).join("")}}\n`;
writeFileSync(join(target, "theme.scoped.css"), `/* ${note} */\n${block(":root", shared)}\n${block(".ds", scoped)}`);

console.log(`Copied ${parts.length} primitives (${files.length} files) from ${git("rev-parse", "--short", "HEAD")}.`);
console.log(`Only inside .ds: ${clashes.map(([n]) => n).join(", ")}`);
