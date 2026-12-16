import { expect, it } from "vitest";
import * as vue from "../src/index.js";

it("exposes useFlow", () => {
  expect(Object.keys(vue)).toEqual(["useFlow"]);
});
