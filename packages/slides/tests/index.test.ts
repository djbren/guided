import { expect, it } from "vitest";
import * as core from "../src/index.js";

it("exposes createSlideDeck", () => {
  expect(Object.keys(core)).toEqual(["createSlideDeck"]);
});
