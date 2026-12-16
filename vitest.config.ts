import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";
import vue from "@vitejs/plugin-vue";

const source = (path: string) =>
  fileURLToPath(new URL(`packages/${path}`, import.meta.url));

export default defineConfig({
  plugins: [vue()],
  resolve: {
    // Tests run against the packages' source, so they need no build.
    alias: [
      {
        find: /^@brendenchu\/slides-vue$/,
        replacement: source("slides-vue/src/index.ts"),
      },
      {
        find: /^@brendenchu\/slides$/,
        replacement: source("slides/src/index.ts"),
      },
      {
        find: /^@brendenchu\/flow-vue$/,
        replacement: source("flow-vue/src/index.ts"),
      },
      {
        find: /^@brendenchu\/flow$/,
        replacement: source("flow/src/index.ts"),
      },
    ],
  },
  test: {
    environment: "node",
    include: ["packages/*/tests/**/*.test.ts", "tests/**/*.test.ts"],
  },
});
