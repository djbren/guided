import { copyFile } from "node:fs/promises";

/**
 * The Vue package re-exports the core's stylesheet (S020). An exports map
 * cannot point into another package, so the build copies it. Run from
 * packages/slides-vue.
 */
await copyFile("../slides/style.css", "dist/style.css");
