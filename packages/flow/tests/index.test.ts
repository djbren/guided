import { expect, it } from "vitest";
import * as core from "../src/index.js";

it("exposes createFlow", () => {
  expect(Object.keys(core)).toEqual(["createFlow"]);
});
