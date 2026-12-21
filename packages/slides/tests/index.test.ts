import { expect, it } from "vitest";
import * as core from "../src/index.js";

// The attribute builders are internal: the controller's view carries their
// output (S046).
it("exposes the controller, the store and the words", () => {
  expect(Object.keys(core).sort()).toEqual([
    "createSlideDeck",
    "createSlideDeckController",
    "defaultMessages",
  ]);
});
