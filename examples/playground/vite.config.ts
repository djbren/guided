import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";

const source = (path: string) =>
  fileURLToPath(new URL(`../../packages/${path}`, import.meta.url));

// The playground runs against the packages' source so it needs no build; the
// packed-consumer checks cover the packages as published.
export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: [
      {
        find: /^@guided-ui\/slides-vue\/style\.css$/,
        replacement: source("slides/style.css"),
      },
      {
        find: /^@guided-ui\/slides-vue$/,
        replacement: source("slides-vue/src/index.ts"),
      },
      {
        find: /^@guided-ui\/slides$/,
        replacement: source("slides/src/index.ts"),
      },
      {
        find: /^@guided-ui\/flow-vue$/,
        replacement: source("flow-vue/src/index.ts"),
      },
      {
        find: /^@guided-ui\/flow$/,
        replacement: source("flow/src/index.ts"),
      },
    ],
  },
  build: {
    rolldownOptions: {
      // The harness is the page the Slides browser tests drive.
      input: { index: "index.html", harness: "harness.html" },
    },
  },
});
