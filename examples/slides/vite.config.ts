import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";

const source = (path: string) =>
  fileURLToPath(new URL(`../../packages/${path}`, import.meta.url));

// The demos run against both packages' source so they need no build; the
// packed-consumer check covers the packages as published.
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
    ],
  },
  build: {
    outDir: "dist",
    rolldownOptions: {
      input: {
        index: "index.html",
        harness: "harness.html",
        fullscreen: "fullscreen.html",
      },
    },
  },
});
