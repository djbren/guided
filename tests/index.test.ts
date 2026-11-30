import { expect, it } from "vitest";
import * as core from "../src/index.js";
import * as vue from "../src/vue/index.js";

it("exposes createFlow from the root entry", () => {
  expect(Object.keys(core)).toEqual(["createFlow"]);
});

it("exposes nothing from the Vue entry before the adapter exists", () => {
  expect(Object.keys(vue)).toEqual([]);
});
