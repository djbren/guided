import { mkdir, readdir, rm } from "node:fs/promises";
import { join, resolve } from "node:path";
import { execFileSync } from "node:child_process";

/**
 * Builds and packs Flow's and Slides' packages from their repositories, then
 * installs the tarballs, which stand in for a release until there is one.
 *
 * Usage: npm run refresh -- <flow repository> <slides repository>
 */
const repositories = process.argv.slice(2);
if (repositories.length !== 2)
  throw new Error(
    "Usage: npm run refresh -- <flow repository> <slides repository>",
  );
const vendor = resolve("vendor");
await rm(vendor, { recursive: true, force: true });
await mkdir(vendor);

const packages = ["packages/core", "packages/vue"];
const workspaces = packages.flatMap((path) => ["--workspace", path]);
for (const repository of repositories.map((path) => resolve(path))) {
  execFileSync("npm", ["run", "build", ...workspaces], {
    cwd: repository,
    stdio: "inherit",
  });
  execFileSync(
    "npm",
    ["pack", ...workspaces, "--pack-destination", vendor, "--silent"],
    { cwd: repository, stdio: "inherit" },
  );
}

const tarballs = (await readdir(vendor)).filter((name) =>
  name.endsWith(".tgz"),
);
if (tarballs.length !== 4)
  throw new Error(`Expected four tarballs, found ${String(tarballs.length)}.`);
execFileSync(
  "npm",
  [
    "install",
    "--no-audit",
    "--no-fund",
    ...tarballs.map((name) => `./${join("vendor", name)}`),
  ],
  { stdio: "inherit" },
);
