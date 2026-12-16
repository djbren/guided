import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { expect, it } from "vitest";

const packages = join(import.meta.dirname, "..", "packages");
const specifier =
  /\bfrom\s+["']([^"']+)["']|\bimport\s*\(\s*["']([^"']+)["']\s*\)/g;

async function files(directory: string): Promise<string[]> {
  const entries = await readdir(directory, { withFileTypes: true });
  const nested = await Promise.all(
    entries.map((entry) => {
      const path = join(directory, entry.name);
      return entry.isDirectory() ? files(path) : Promise.resolve([path]);
    }),
  );
  return nested.flat();
}

/**
 * Every specifier a package's source imports, except paths inside its own
 * source folder. A path that climbs out of it is reported too.
 */
async function imports(name: string): Promise<string[]> {
  const found = new Set<string>();
  for (const path of await files(join(packages, name, "src")))
    for (const match of (await readFile(path, "utf8")).matchAll(specifier)) {
      const target = match[1] ?? match[2] ?? "";
      if (!target.startsWith("./")) found.add(target);
    }
  return [...found].sort();
}

it("keeps the core free of every import outside itself", async () => {
  expect(await imports("slides")).toEqual([]);
});

it("lets the Vue package reach the core only through its package name", async () => {
  const allowed = new Set(["@brendenchu/slides", "vue"]);
  const found = await imports("slides-vue");
  expect(found.filter((target) => !allowed.has(target))).toEqual([]);
  expect(found).toContain("@brendenchu/slides");
});
