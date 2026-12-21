import { expect, it } from "vitest";
import * as core from "../src/index.js";

it("exposes the controller, the store, the words and the attribute builders", () => {
  expect(Object.keys(core).sort()).toEqual([
    "createSlideDeck",
    "createSlideDeckController",
    "defaultMessages",
    "rootAttributes",
    "slideAttributes",
    "slidePhase",
  ]);
});
