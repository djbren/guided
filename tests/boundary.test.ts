import { readdir, readFile } from "node:fs/promises";
import { join, relative } from "node:path";
import { expect, it } from "vitest";

const source = join(import.meta.dirname, "..", "src");
const vueImport = /\bfrom\s+["']vue["']|\bimport\s*\(\s*["']vue["']\s*\)/;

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

it("keeps Vue imports inside src/vue", async () => {
  const offenders: string[] = [];
  for (const path of await files(source)) {
    const name = relative(source, path);
    if (name.startsWith("vue")) continue;
    if (vueImport.test(await readFile(path, "utf8"))) offenders.push(name);
  }
  expect(offenders).toEqual([]);
});
