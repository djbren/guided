import { access, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { execFileSync } from "node:child_process";

/**
 * Packs Flow and installs it into a clean consumer, offline. The root entry is
 * exercised first with Vue absent, proving Vue is optional; then Vue is added
 * and the /vue entry is exercised and type-checked.
 */
const root = resolve(".");
const temp = await mkdtemp(join(tmpdir(), "flow-package-"));

/** @param {string[]} args */
function npm(args) {
  return execFileSync("npm", args, { cwd: temp, encoding: "utf8" });
}

/** @param {string} file */
function node(file) {
  execFileSync(process.execPath, [join(temp, file)], {
    cwd: temp,
    stdio: "pipe",
  });
}

/**
 * @param {string} file
 * @param {string} lib Type libraries the consumer compiles with.
 */
function typecheck(file, lib) {
  execFileSync(
    process.execPath,
    [
      join(root, "node_modules/typescript/bin/tsc"),
      "--noEmit",
      "--strict",
      "--lib",
      lib,
      "--module",
      "NodeNext",
      "--moduleResolution",
      "NodeNext",
      join(temp, file),
    ],
    { cwd: temp, stdio: "pipe" },
  );
}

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
  for (const required of [
    "dist/index.js",
    "dist/index.d.ts",
    "dist/vue/index.js",
    "dist/vue/index.d.ts",
  ])
    if (!paths.includes(required))
      throw new Error(`Packed artifact is missing ${required}.`);
  if (paths.some((path) => !/^(dist\/|README\.md$|package\.json$)/.test(path)))
    throw new Error("Unexpected package contents.");

  await writeFile(
    join(temp, "package.json"),
    JSON.stringify({ private: true, type: "module" }),
  );
  npm([
    "install",
    "--offline",
    "--ignore-scripts",
    "--no-audit",
    "--no-fund",
    join(temp, packed.filename),
  ]);

  // Stage 1: the root entry works with Vue absent.
  const vueInstalled = await access(join(temp, "node_modules/vue")).then(
    () => true,
    () => false,
  );
  if (vueInstalled)
    throw new Error("Vue was installed although it is an optional peer.");
  const name = JSON.stringify(manifest.name);
  await writeFile(
    join(temp, "core.mjs"),
    `import { createFlow } from ${name};
const flow = createFlow({ id: "check", revision: "1", steps: [{ id: "a" }, { id: "b" }] });
const first = await flow.next();
const second = await flow.next();
if (first.status !== "advanced" || second.status !== "completed")
  throw new Error("Packed engine journey failed.");`,
  );
  node("core.mjs");
  await writeFile(
    join(temp, "core.ts"),
    `import { createFlow } from ${name};
import type { FlowNextOutcome } from ${name};
const flow = createFlow({ id: "check", revision: "1", steps: [{ id: "a" }] });
const outcome: Promise<FlowNextOutcome> = flow.next();
void outcome;`,
  );
  typecheck("core.ts", "ES2023");

  // Stage 2: with Vue installed, the /vue entry works and type-checks.
  const vue = manifest.devDependencies["vue"];
  if (!vue) throw new Error("vue is missing from devDependencies.");
  npm([
    "install",
    "--offline",
    "--ignore-scripts",
    "--no-audit",
    "--no-fund",
    `vue@${vue}`,
  ]);
  const adapter = JSON.stringify(`${manifest.name}/vue`);
  await writeFile(
    join(temp, "vue.mjs"),
    `import { effectScope } from "vue";
import { useFlow } from ${adapter};
const scope = effectScope();
const flow = scope.run(() => useFlow({ id: "check", revision: "1", steps: [{ id: "a", label: "A" }] }));
if (flow.state.value.current !== "a") throw new Error("Packed adapter failed.");
scope.stop();
if (!flow.state.value.disposed) throw new Error("Packed adapter did not dispose.");`,
  );
  node("vue.mjs");
  await writeFile(
    join(temp, "vue.ts"),
    `import { effectScope } from "vue";
import { useFlow } from ${adapter};
import type { UseFlowReturn } from ${adapter};
const flow: UseFlowReturn | undefined = effectScope().run(() =>
  useFlow({ id: "check", revision: "1", steps: [{ id: "a", label: "A" }] }),
);
void flow;`,
  );
  typecheck("vue.ts", "ES2023,DOM");

  console.log(
    "Packed contents, the engine without Vue, and the Vue adapter (runtime and types) passed.",
  );
} finally {
  await rm(temp, { recursive: true, force: true });
}
