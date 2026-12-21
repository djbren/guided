import {
  access,
  mkdtemp,
  readFile,
  realpath,
  rm,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join, resolve } from "node:path";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { checkTreeShaking } from "./tree-shaking.mjs";

/**
 * Packs both Slides packages and installs them into a clean npm consumer.
 * The core is imported first with Vue absent, proving it needs nothing; then
 * the Vue package and Vue are added, imported and type-checked, on the
 * lowest Vue the peer range allows and on the pinned one.
 * Types are checked on the lowest TypeScript the READMEs state and on the
 * repository's own.
 */
const root = resolve(".");
const lowestTypeScript = "5.4.5";
const temp = await mkdtemp(join(tmpdir(), "slides-package-"));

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
  const packed = ["packages/slides", "packages/slides-vue"].map((directory) => {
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
  const core = await manifest("packages/slides");
  const adapter = await manifest("packages/slides-vue");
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
      name === core.name ? "style.css" : "dist/style.css",
    ])
      if (!paths.includes(required))
        throw new Error(`${name} is missing ${required}.`);
    if (
      paths.some(
        (path) =>
          !/^(dist\/|style\.css$|README\.md$|LICENSE$|package\.json$)/.test(
            path,
          ),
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

  // Stage 1: the core works with Vue absent.
  const vueInstalled = await access(join(temp, "node_modules/vue")).then(
    () => true,
    () => false,
  );
  if (vueInstalled)
    throw new Error(
      "Vue was installed although the core does not depend on it.",
    );
  const name = JSON.stringify(core.name);
  await writeFile(
    join(temp, "core.mjs"),
    `import * as core from ${name};
if (typeof core !== "object") throw new Error("Packed core import failed.");`,
  );
  node("core.mjs");
  await writeFile(
    join(temp, "core.mjs"),
    `import { createSlideDeck } from ${name};
const deck = createSlideDeck({ slides: [{ id: "a", label: "A" }, { id: "b", label: "B" }] });
if (!deck.next() || deck.getState().current !== "b")
  throw new Error("Packed core failed.");`,
  );
  node("core.mjs");
  await writeFile(
    join(temp, "core.ts"),
    `import { createSlideDeck } from ${name};
import type { SlideDeckState } from ${name};
const state: SlideDeckState = createSlideDeck({ slides: [] }).getState();
void state;`,
  );
  typecheck("core.ts", "ES2023,DOM");

  // Stage 2: with the Vue package and Vue installed, it imports and
  // type-checks.
  const pinned = adapter.devDependencies?.["vue"];
  if (!pinned)
    throw new Error("vue is missing from the Vue package's devDependencies.");
  const lowest = /^\^(\d+\.\d+\.\d+)$/.exec(
    adapter.peerDependencies?.["vue"] ?? "",
  )?.[1];
  if (!lowest)
    throw new Error("The Vue package's vue peer range must be a caret range.");
  const entry = JSON.stringify(adapter.name);
  await writeFile(
    join(temp, "vue.mjs"),
    `import * as components from ${entry};
if (typeof components !== "object") throw new Error("Packed Vue import failed.");`,
  );
  await writeFile(
    join(temp, "vue.ts"),
    `import * as components from ${entry};
void components;`,
  );
  await writeFile(
    join(temp, "vue-types.ts"),
    `import type { Slide, SlideDeckMessages, SlidePhase, SlideDeckValidity } from ${entry};
const slide: Slide = { id: "a", label: "A" };
const next: SlideDeckMessages["next"] = "Next";
const phase: SlidePhase = "idle";
const validity: SlideDeckValidity = "valid";
void [slide, next, phase, validity];`,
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
    typecheck("vue-types.ts", "ES2023,DOM");
  }

  // The Vue package re-exports the core's types only, never its runtime.
  await writeFile(
    join(temp, "vue-runtime.ts"),
    `import { createSlideDeck } from ${entry};
void createSlideDeck;`,
  );
  let leaked = true;
  try {
    typecheck("vue-runtime.ts", "ES2023,DOM");
  } catch {
    leaked = false;
  }
  if (leaked)
    throw new Error(
      `${adapter.name} declarations advertise core runtime exports it does not have.`,
    );

  // Both packages export the same stylesheet, and no JavaScript loads CSS.
  // Resolve from the consumer, never from this repository's own packages.
  const consumer = createRequire(join(temp, "package.json"));
  const installed = join(await realpath(temp), "node_modules");
  const styles = await Promise.all(
    [core.name, adapter.name].map((pkg) => {
      const file = consumer.resolve(`${pkg}/style.css`);
      if (!file.startsWith(installed))
        throw new Error(`${pkg}/style.css resolved outside the consumer.`);
      return readFile(file, "utf8");
    }),
  );
  if (!styles[0] || styles[0] !== styles[1])
    throw new Error("The two packages' style.css differ.");
  for (const pkg of ["@guided-ui/slides", "@guided-ui/slides-vue"]) {
    const script = await readFile(
      join(temp, "node_modules", pkg, "dist/index.js"),
      "utf8",
    );
    if (/\.css\b/.test(script))
      throw new Error(`${pkg} JavaScript refers to CSS.`);
  }

  // Only the stylesheets have side effects: a bundler drops unused code but
  // keeps an imported style.css.
  await checkTreeShaking(temp, {
    manifests: await Promise.all(
      [core.name, adapter.name].map((pkg) =>
        manifest(join(temp, "node_modules", pkg)),
      ),
    ),
    expected: { [core.name]: ["*.css"], [adapter.name]: ["*.css"] },
    styles: [`${adapter.name}/style.css`],
  });

  console.log(
    "Packed contents, the core without Vue, the Vue package (runtime and types) and tree shaking passed.",
  );
} finally {
  await rm(temp, { recursive: true, force: true });
}
