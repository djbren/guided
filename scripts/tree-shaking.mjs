import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { build } from "vite";

/**
 * Checks each installed manifest's `sideEffects` exactly, then bundles a
 * consumer that imports the packages without using them, with the
 * repository's Vite, and checks that no library code is left and each
 * imported stylesheet survives. The exact check is what keeps CSS in the list:
 * Vite keeps imported CSS whatever the field says, but webpack drops it under
 * `false`. Vite also drops Flow's pure modules without the field, so the
 * bundle guards against code with side effects creeping in.
 *
 * @param {string} temp The consumer, with the packages installed.
 * @param {{ manifests: { name: string, sideEffects?: unknown }[], expected: Record<string, unknown>, styles?: string[] }} options
 */
export async function checkTreeShaking(temp, { manifests, expected, styles }) {
  for (const { name, sideEffects } of manifests)
    if (JSON.stringify(sideEffects) !== JSON.stringify(expected[name]))
      throw new Error(
        `${name} must set sideEffects to ${JSON.stringify(expected[name])}.`,
      );

  const entry = join(temp, "shake.mjs");
  await writeFile(
    entry,
    [...(styles ?? []), ...manifests.map(({ name }) => name)]
      .map((specifier) => `import ${JSON.stringify(specifier)};`)
      .join("\n"),
  );
  const output = await build({
    root: temp,
    configFile: false,
    logLevel: "silent",
    build: {
      write: false,
      minify: false,
      modulePreload: false,
      rollupOptions: { input: entry },
    },
  });
  const chunks = (Array.isArray(output) ? output : [output]).flatMap(
    (result) => ("output" in result ? result.output : []),
  );
  const code = chunks
    .filter((chunk) => chunk.type === "chunk")
    .map((chunk) => chunk.code)
    .join("")
    .trim();
  if (code)
    throw new Error(
      `Unused imports of ${manifests.map(({ name }) => name).join(" and ")} left code in a bundle:\n${code.slice(0, 400)}`,
    );
  if (styles) {
    const css = chunks
      .flatMap((chunk) =>
        chunk.type === "asset" && chunk.fileName.endsWith(".css")
          ? [String(chunk.source)]
          : [],
      )
      .join("");
    if (!css.includes("data-slides"))
      throw new Error("A bundle dropped the imported style.css.");
  }
}
