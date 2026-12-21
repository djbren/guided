import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { execFileSync } from "node:child_process";

/**
 * Publishes every package whose version is not on npm yet, then tags it, for
 * the publish workflow (G026). pnpm packs, because only pnpm replaces
 * `workspace:*` with the exact version; the npm CLI publishes the tarball,
 * because it is the documented client for trusted publishing, which also
 * attaches provenance. Each core goes before its Vue package, which depends on
 * exactly that version. With `--dry-run`, nothing is published or tagged.
 */
const dryRun = process.argv.includes("--dry-run");
const directories = [
  "packages/slides",
  "packages/slides-vue",
  "packages/flow",
  "packages/flow-vue",
];
const temp = await mkdtemp(join(tmpdir(), "guided-publish-"));

/**
 * @param {string} command
 * @param {string[]} args
 */
function run(command, args) {
  return execFileSync(command, args, {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
}

/**
 * Whether this exact version is on npm. Only "not found" means no: any other
 * failure stops the release rather than risk publishing twice.
 *
 * @param {string} name
 * @param {string} version
 */
function published(name, version) {
  try {
    return (
      run("npm", ["view", `${name}@${version}`, "version", "--json"]).trim() !==
      ""
    );
  } catch (error) {
    const output = String(
      /** @type {{ stdout?: unknown, stderr?: unknown }} */ (error).stderr ??
        "",
    );
    if (/\bE404\b/.test(output)) return false;
    throw error;
  }
}

try {
  let count = 0;
  for (const directory of directories) {
    /** @type {{ name: string, version: string }} */
    const { name, version } = JSON.parse(
      await readFile(join(directory, "package.json"), "utf8"),
    );
    if (published(name, version)) {
      console.log(`${name}@${version} is already on npm.`);
      continue;
    }
    /** @type {{ filename: string }} */
    const packed = JSON.parse(
      run("pnpm", [
        "--dir",
        directory,
        "pack",
        "--json",
        "--pack-destination",
        temp,
      ]),
    );
    const tarball = join(temp, basename(packed.filename));
    const args = ["publish", tarball, "--access", "public"];
    if (dryRun) args.push("--dry-run");
    execFileSync("npm", args, { stdio: "inherit" });
    const tag = `${name}@${version}`;
    if (!dryRun) run("git", ["tag", tag]);
    console.log(`${dryRun ? "Would publish" : "Published"} ${tag}.`);
    count += 1;
  }
  console.log(
    count
      ? `${count} ${count === 1 ? "package" : "packages"} ${dryRun ? "would be " : ""}published.`
      : "Nothing to publish.",
  );
} finally {
  await rm(temp, { recursive: true, force: true });
}
