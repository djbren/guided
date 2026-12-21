import { access, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join, resolve } from "node:path";
import { execFileSync } from "node:child_process";
import { checkTreeShaking } from "./tree-shaking.mjs";

/**
 * Packs both Flow packages and installs them into a clean npm consumer.
 * The engine is exercised first with Vue absent, proving it needs nothing;
 * then the Vue adapter and Vue are added, exercised and type-checked,
 * on the lowest Vue the peer range allows and on the pinned one.
 * Types are checked on the lowest TypeScript the READMEs state and on the
 * repository's own.
 */
const root = resolve(".");
const lowestTypeScript = "5.4.5";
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
  for (const directory of [temp, root])
    execFileSync(
      process.execPath,
      [
        join(directory, "node_modules/typescript/bin/tsc"),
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
  const packed = ["packages/flow", "packages/flow-vue"].map((directory) => {
    /** @type {{ filename: string, name: string, files: { path: string }[] }} */
    const result = JSON.parse(
      execFileSync(
        "pnpm",
        ["--dir", directory, "pack", "--json", "--pack-destination", temp],
        { encoding: "utf8" },
      ),
    );
    return { ...result, filename: basename(result.filename) };
  });
  /** @param {string} directory */
  async function manifest(directory) {
    /** @type {{ name: string, version: string, sideEffects?: unknown, dependencies?: Record<string, string>, devDependencies?: Record<string, string>, peerDependencies?: Record<string, string> }} */
    const parsed = JSON.parse(
      await readFile(join(directory, "package.json"), "utf8"),
    );
    return parsed;
  }
  const core = await manifest("packages/flow");
  const adapter = await manifest("packages/flow-vue");
  /** @param {string} name */
  function tarball(name) {
    const found = packed.find((entry) => entry.name === name);
    if (!found) throw new Error(`pnpm pack produced no ${name} artifact.`);
    const paths = found.files.map((file) => file.path);
    for (const required of [
      "dist/index.js",
      "dist/index.d.ts",
      "README.md",
      "LICENSE",
    ])
      if (!paths.includes(required))
        throw new Error(`${name} is missing ${required}.`);
    if (
      paths.some(
        (path) => !/^(dist\/|README\.md$|LICENSE$|package\.json$)/.test(path),
      )
    )
      throw new Error(`${name} has unexpected contents.`);
    return join(temp, found.filename);
  }
  // pnpm replaces workspace:* with the exact version when it packs.
  /** @type {{ dependencies?: Record<string, string> }} */
  const packedAdapter = JSON.parse(
    execFileSync(
      "tar",
      ["-xOzf", tarball(adapter.name), "package/package.json"],
      { encoding: "utf8" },
    ),
  );
  if (packedAdapter.dependencies?.[core.name] !== core.version)
    throw new Error(
      `${adapter.name} must depend on exactly ${core.name}@${core.version}.`,
    );

  await writeFile(
    join(temp, "package.json"),
    JSON.stringify({ private: true, type: "module" }),
  );
  npm([
    "install",
    "--prefer-offline",
    "--ignore-scripts",
    "--no-audit",
    "--no-fund",
    tarball(core.name),
    `typescript@${lowestTypeScript}`,
  ]);

  // Stage 1: the root entry works with Vue absent.
  const vueInstalled = await access(join(temp, "node_modules/vue")).then(
    () => true,
    () => false,
  );
  if (vueInstalled)
    throw new Error("Vue was installed although it is an optional peer.");
  const name = JSON.stringify(core.name);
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
const flow = createFlow({
  id: "check",
  revision: "1",
  steps: [{ id: "a" }],
  // The signal is typed without the DOM or Node libraries.
  save: (_id, { signal }) => {
    const aborted: boolean = signal.aborted;
    void aborted;
  },
});
const outcome: Promise<FlowNextOutcome> = flow.next();
void outcome;`,
  );
  typecheck("core.ts", "ES2023");

  // Stage 2: with the adapter and Vue installed, the adapter works and
  // type-checks, including the engine types it re-exports.
  const pinned = adapter.devDependencies?.["vue"];
  if (!pinned)
    throw new Error("vue is missing from the adapter's devDependencies.");
  const lowest = /^\^(\d+\.\d+\.\d+)$/.exec(
    adapter.peerDependencies?.["vue"] ?? "",
  )?.[1];
  if (!lowest)
    throw new Error("The adapter's vue peer range must be a caret range.");
  const entry = JSON.stringify(adapter.name);
  await writeFile(
    join(temp, "vue.mjs"),
    `import { effectScope } from "vue";
import { useFlow } from ${entry};
const scope = effectScope();
const flow = scope.run(() => useFlow({ id: "check", revision: "1", steps: [{ id: "a", label: "A" }] }));
if (flow.state.value.current !== "a") throw new Error("Packed adapter failed.");
scope.stop();
if (!flow.state.value.disposed) throw new Error("Packed adapter did not dispose.");`,
  );
  await writeFile(
    join(temp, "vue.ts"),
    `import { effectScope } from "vue";
import { useFlow } from ${entry};
import type { FlowNextOutcome, UseFlowReturn } from ${entry};
// Step IDs are inferred, so the journey's type names them.
const flow: UseFlowReturn<"a"> | undefined = effectScope().run(() =>
  useFlow({ id: "check", revision: "1", steps: [{ id: "a", label: "A" }] }),
);
const outcome: Promise<FlowNextOutcome<"a">> | undefined = flow?.next();
void outcome;`,
  );
  // The lowest Vue the peer range allows, then the pinned one.
  for (const version of [lowest, pinned]) {
    npm([
      "install",
      "--prefer-offline",
      "--ignore-scripts",
      "--no-audit",
      "--no-fund",
      tarball(adapter.name),
      `vue@${version}`,
    ]);
    const installed = await manifest(join(temp, "node_modules/vue"));
    if (installed.version !== version)
      throw new Error(`Expected vue@${version}, got ${installed.version}.`);
    node("vue.mjs");
    typecheck("vue.ts", "ES2023,DOM");
  }

  // Neither package has side effects, so a bundler drops what goes unused.
  await checkTreeShaking(temp, {
    manifests: await Promise.all(
      [core.name, adapter.name].map((pkg) =>
        manifest(join(temp, "node_modules", pkg)),
      ),
    ),
    expected: { [core.name]: false, [adapter.name]: false },
  });

  console.log(
    "Packed contents, the engine without Vue, the Vue adapter (runtime and types) and tree shaking passed.",
  );
} finally {
  await rm(temp, { recursive: true, force: true });
}
