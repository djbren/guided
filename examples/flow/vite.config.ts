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
        find: /^@brendenchu\/flow-vue$/,
        replacement: source("flow-vue/src/index.ts"),
      },
      {
        find: /^@brendenchu\/flow$/,
        replacement: source("flow/src/index.ts"),
      },
    ],
  },
  build: {
    outDir: "dist",
    rolldownOptions: {
      input: { brief: "index.html", equipment: "equipment.html" },
    },
  },
});
