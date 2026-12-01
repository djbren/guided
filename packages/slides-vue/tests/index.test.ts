import { expect, it } from "vitest";
import * as vue from "../src/index.js";

it("exposes no runtime exports before the first version", () => {
  expect(Object.keys(vue)).toEqual([]);
});
