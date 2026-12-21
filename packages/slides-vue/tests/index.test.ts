import { expect, expectTypeOf, it } from "vitest";
import * as vue from "../src/index.js";
import type {
  Slide,
  SlideDeckEmptyScope,
  SlideDeckMessages,
  SlideDeckValidity,
  SlidePhase,
  SlideScope,
} from "../src/index.js";

it("exposes SlideDeck and SlideControls", () => {
  expect(Object.keys(vue).sort()).toEqual(["SlideControls", "SlideDeck"]);
});

it("re-exports only the core types its API uses", () => {
  expectTypeOf<SlideScope["slide"]>().toEqualTypeOf<Slide>();
  expectTypeOf<SlideScope["phase"]>().toEqualTypeOf<SlidePhase>();
  expectTypeOf<
    SlideDeckEmptyScope["validity"]
  >().toEqualTypeOf<SlideDeckValidity>();
  expectTypeOf<SlideDeckMessages["next"]>().toEqualTypeOf<string>();
  // The store's and state's types are the core's, not re-exported (S046).
  // @ts-expect-error SlideDeckStore is not exported here.
  expectTypeOf<vue.SlideDeckStore>().toBeObject();
  // @ts-expect-error SlideDeckState is not exported here.
  expectTypeOf<vue.SlideDeckState>().toBeObject();
});
