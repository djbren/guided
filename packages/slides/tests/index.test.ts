import { expect, it } from "vitest";
import * as core from "../src/index.js";

it("exposes the store, the motion helper and the attribute builders", () => {
  expect(Object.keys(core).sort()).toEqual([
    "announcement",
    "attachInput",
    "createSlideDeck",
    "defaultMessages",
    "readsRightToLeft",
    "rootAttributes",
    "settleAfterMotion",
    "slideAttributes",
    "slidePhase",
    "swipeThreshold",
  ]);
});
