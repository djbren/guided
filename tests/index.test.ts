import { expect, it } from "vitest";
import * as core from "../src/index.js";
import * as vue from "../src/vue/index.js";

it("exposes createFlow from the root entry", () => {
  expect(Object.keys(core)).toEqual(["createFlow"]);
});

it("exposes useFlow from the Vue entry", () => {
  expect(Object.keys(vue)).toEqual(["useFlow"]);
});
