/**
 * Type-level tests: `SlideDeckState` is a union on `validity` and `phase`, so
 * checking either narrows every field that is fixed with it. The type checks
 * run these; at run time they only confirm the states exist.
 */
import { describe, expectTypeOf, it } from "vitest";
import { createSlideDeck } from "../src/index.js";
import type {
  Slide,
  SlideDeckDirection,
  SlideDeckEmptyState,
  SlideDeckIdleState,
  SlideDeckInvalidCurrentState,
  SlideDeckInvalidSlidesState,
  SlideDeckMovingState,
  SlideDeckPhase,
  SlideDeckState,
  SlideDeckValidity,
  SlideDeckValidState,
} from "../src/index.js";

// Slides typed as plain `Slide[]`, so the state uses `string` IDs.
const slides: Slide[] = [{ id: "a", label: "Alpha" }];
const deck = createSlideDeck({ slides });

describe("SlideDeckState", () => {
  it("is the union of its states", () => {
    expectTypeOf(deck.getState()).toEqualTypeOf<SlideDeckState>();
    expectTypeOf<SlideDeckValidState>().toEqualTypeOf<
      SlideDeckIdleState | SlideDeckMovingState
    >();
    expectTypeOf<SlideDeckState>().toEqualTypeOf<
      | SlideDeckValidState
      | SlideDeckInvalidCurrentState
      | SlideDeckEmptyState
      | SlideDeckInvalidSlidesState
    >();
  });

  it("narrows a valid state on its validity", () => {
    const state = deck.getState();
    if (state.validity !== "valid") return;
    expectTypeOf(state).toEqualTypeOf<SlideDeckValidState>();
    expectTypeOf(state.current).toEqualTypeOf<string>();
    expectTypeOf(state.currentSlide).toEqualTypeOf<Slide>();
  });

  it("narrows a moving state on its phase", () => {
    const state = deck.getState();
    if (state.phase !== "moving") return;
    expectTypeOf(state).toEqualTypeOf<SlideDeckMovingState>();
    expectTypeOf(state.validity).toEqualTypeOf<"valid">();
    expectTypeOf(state.leaving).toEqualTypeOf<string>();
    expectTypeOf(state.direction).toEqualTypeOf<SlideDeckDirection>();
  });

  it("has nothing leaving while idle", () => {
    type Idle = Extract<SlideDeckState, { phase: "idle" }>;
    expectTypeOf<Idle["leaving"]>().toEqualTypeOf<null>();
    expectTypeOf<Idle["direction"]>().toEqualTypeOf<null>();
  });

  it("fixes what cannot vary when no slide is shown", () => {
    type Unshown = Exclude<SlideDeckState, { validity: "valid" }>;
    expectTypeOf<Unshown["currentSlide"]>().toEqualTypeOf<null>();
    expectTypeOf<Unshown["position"]>().toEqualTypeOf<0>();
    expectTypeOf<Unshown["canNext"]>().toEqualTypeOf<false>();
    expectTypeOf<Unshown["canPrevious"]>().toEqualTypeOf<false>();
    expectTypeOf<Unshown["phase"]>().toEqualTypeOf<"idle">();
  });

  it("keeps an unknown current and fixes what an empty deck has", () => {
    expectTypeOf<SlideDeckInvalidCurrentState["current"]>().toEqualTypeOf<
      string | null
    >();
    expectTypeOf<
      SlideDeckInvalidCurrentState["count"]
    >().toEqualTypeOf<number>();
    expectTypeOf<SlideDeckInvalidSlidesState["current"]>().toEqualTypeOf<
      string | null
    >();
    expectTypeOf<SlideDeckInvalidSlidesState["count"]>().toEqualTypeOf<0>();
    expectTypeOf<SlideDeckEmptyState["current"]>().toEqualTypeOf<null>();
    expectTypeOf<SlideDeckEmptyState["count"]>().toEqualTypeOf<0>();
  });

  it("derives the validity, phase and direction types from the states", () => {
    expectTypeOf<SlideDeckValidity>().toEqualTypeOf<
      "valid" | "empty" | "invalid-current" | "invalid-slides"
    >();
    expectTypeOf<SlideDeckPhase>().toEqualTypeOf<"idle" | "moving">();
    expectTypeOf<SlideDeckDirection>().toEqualTypeOf<"next" | "previous">();
  });
});
