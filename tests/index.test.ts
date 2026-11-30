import { expect, it } from "vitest";
import * as core from "../src/index.js";
import * as vue from "../src/vue/index.js";

it("exposes no runtime exports before the engine exists", () => {
  expect(Object.keys(core)).toEqual([]);
  expect(Object.keys(vue)).toEqual([]);
});
