import { defineConfig } from "tsdown";
import vue from "unplugin-vue/rolldown";

// One bundle and one declaration file, so consumers on any module resolution
// can import the components' types without resolving .vue files.
export default defineConfig({
  entry: ["src/index.ts"],
  format: "esm",
  platform: "neutral",
  // The browsers Vite targets by default.
  target: ["chrome111", "edge111", "firefox114", "safari16.4"],
  tsconfig: "tsconfig.build.json",
  plugins: [vue({ isProduction: true })],
  dts: { tsc: { vue: true } },
  copy: [{ from: "../slides/style.css", to: "dist" }],
});
