import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    // Tests run against the engine's source, so they need no build.
    alias: [
      {
        find: /^@brendenchu\/flow$/,
        replacement: fileURLToPath(
          new URL("packages/flow/src/index.ts", import.meta.url),
        ),
      },
    ],
  },
  test: {
    environment: "node",
    include: ["packages/*/tests/**/*.test.ts", "tests/**/*.test.ts"],
  },
});
