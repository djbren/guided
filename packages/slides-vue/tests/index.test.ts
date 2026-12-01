import { expect, it } from "vitest";
import * as vue from "../src/index.js";

it("exposes SlideDeck and SlideControls", () => {
  expect(Object.keys(vue).sort()).toEqual(["SlideControls", "SlideDeck"]);
});
