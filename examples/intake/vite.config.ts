import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";

const source = (path: string) =>
  fileURLToPath(new URL(`../../packages/${path}`, import.meta.url));

// The demo runs against the packages' source so it needs no build; the
// packed-consumer checks cover the packages as published.
export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: [
      {
        find: /^@brendenchu\/slides-vue\/style\.css$/,
        replacement: source("slides/style.css"),
      },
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
});
