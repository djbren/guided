import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { execFileSync } from "node:child_process";

const root = resolve(".");
const temp = await mkdtemp(join(tmpdir(), "flow-package-"));
try {
  /** @type {{ name: string, devDependencies: Record<string, string> }} */
  const manifest = JSON.parse(await readFile("package.json", "utf8"));
  /** @type {{ filename: string, files: { path: string }[] }[]} */
  const packages = JSON.parse(
    execFileSync("npm", ["pack", "--json", "--pack-destination", temp], {
      encoding: "utf8",
    }),
  );
  const packed = packages[0];
  if (!packed) throw new Error("npm pack returned no artifact.");
  const paths = packed.files.map((file) => file.path);
  if (
    !paths.includes("dist/index.js") ||
    !paths.includes("dist/index.d.ts") ||
    !paths.includes("dist/vue/index.js") ||
    !paths.includes("dist/vue/index.d.ts") ||
    paths.some((path) => !/^(dist\/|README\.md$|package\.json$)/.test(path))
  ) {
    throw new Error("Unexpected package contents.");
  }
  await writeFile(
    join(temp, "package.json"),
    JSON.stringify({ private: true, type: "module" }),
  );
  execFileSync(
    "npm",
    [
      "install",
      "--offline",
      "--ignore-scripts",
      "--no-audit",
      "--no-fund",
      join(temp, packed.filename),
      ...Object.entries(manifest.devDependencies)
        .filter(
          ([name]) => name === "@types/react" || name === "@types/react-dom",
        )
        .map(([name, version]) => `${name}@${version}`),
    ],
    { cwd: temp, stdio: "pipe" },
  );
  await writeFile(
    join(temp, "consumer.mjs"),
    `import * as core from ${JSON.stringify(manifest.name)}; import * as vue from ${JSON.stringify(manifest.name + "/vue")}; if (typeof core !== "object" || typeof vue !== "object") throw Error("Packed import failed");`,
  );
  execFileSync(process.execPath, [join(temp, "consumer.mjs")], {
    cwd: temp,
    stdio: "pipe",
  });
  await writeFile(
    join(temp, "consumer.ts"),
    `import * as core from ${JSON.stringify(manifest.name)}; import * as vue from ${JSON.stringify(manifest.name + "/vue")}; void core; void vue;`,
  );
  execFileSync(
    process.execPath,
    [
      join(root, "node_modules/typescript/bin/tsc"),
      "--noEmit",
      "--strict",
      "--module",
      "NodeNext",
      "--moduleResolution",
      "NodeNext",
      join(temp, "consumer.ts"),
    ],
    { cwd: temp, stdio: "pipe" },
  );
  console.log(
    "Packed contents, isolated Node import and TypeScript consumer passed.",
  );
} finally {
  await rm(temp, { recursive: true, force: true });
}
