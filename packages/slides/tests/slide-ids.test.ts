/**
 * Type-level tests: slide IDs are inferred from the slides, so a mistyped ID
 * fails to compile, and slides built at run time fall back to `string`. The
 * type checks run these; at run time they only exercise the calls.
 */
import { describe, expectTypeOf, it } from "vitest";
import { slideAttributes } from "../src/attributes.js";
import { createSlideDeck, createSlideDeckController } from "../src/index.js";
import type {
  Slide,
  SlideDeckController,
  SlideDeckRequest,
  SlideDeckState,
  SlideDeckStore,
  SlideDeckView,
} from "../src/index.js";

type Id = "harbour" | "meadow";
const slides = [
  { id: "harbour", label: "Harbour at dawn" },
  { id: "meadow", label: "Meadow in summer" },
] as const;

describe("the store's slide IDs", () => {
  const deck = createSlideDeck({ slides });

  it("are inferred from the slides", () => {
    expectTypeOf(deck).toEqualTypeOf<SlideDeckStore<Id>>();
    expectTypeOf(deck.getState()).toEqualTypeOf<SlideDeckState<Id>>();
  });

  it("are inferred from inline slides too", () => {
    const inline = createSlideDeck({ slides: [{ id: "a", label: "A" }] });
    expectTypeOf(inline).toEqualTypeOf<SlideDeckStore<"a">>();
  });

  it("reach the state", () => {
    const state = deck.getState();
    expectTypeOf(state.current).toEqualTypeOf<Id | null>();
    expectTypeOf(state.slides).toEqualTypeOf<readonly Slide<Id>[]>();
    if (state.validity === "valid") {
      expectTypeOf(state.current).toEqualTypeOf<Id>();
      expectTypeOf(state.currentSlide).toEqualTypeOf<Slide<Id>>();
    }
    if (state.phase === "moving")
      expectTypeOf(state.leaving).toEqualTypeOf<Id>();
  });

  it("must be known to show, go, requests and current", () => {
    expectTypeOf(deck.show).parameter(0).toEqualTypeOf<Id>();
    expectTypeOf(deck.go).parameter(0).toEqualTypeOf<Id>();
    expectTypeOf(deck.request).returns.toEqualTypeOf<Id | null>();
    // Never called: the checks are on the types.
    const typos = () => {
      // @ts-expect-error -- not one of the deck's slides.
      deck.go("harbor");
      // @ts-expect-error -- not one of the deck's slides.
      deck.request({ type: "go", id: "harbor" });
      // @ts-expect-error -- not one of the deck's slides.
      deck.configure({ current: "harbor" });
      // @ts-expect-error -- not one of the deck's slides.
      createSlideDeck({ slides, current: "harbor" });
    };
    expectTypeOf(typos).toBeFunction();
  });

  it("type the attribute builders", () => {
    expectTypeOf(slideAttributes<Id>)
      .parameter(1)
      .toEqualTypeOf<Id>();
  });

  it("fall back to string for slides built at run time", () => {
    const built: Slide[] = ["a", "b"].map((id) => ({ id, label: id }));
    const store = createSlideDeck({ slides: built });
    expectTypeOf(store).toEqualTypeOf<SlideDeckStore>();
    expectTypeOf(store.getState().current).toEqualTypeOf<string | null>();
  });
});

describe("the controller's slide IDs", () => {
  const controller = createSlideDeckController({
    id: "deck",
    label: "Gallery",
    slides,
    onRequest: (request, target) => {
      expectTypeOf(request).toEqualTypeOf<SlideDeckRequest<Id>>();
      expectTypeOf(target).toEqualTypeOf<Id>();
    },
  });

  it("are inferred from the slides and reach the view", () => {
    expectTypeOf(controller).toEqualTypeOf<SlideDeckController<Id>>();
    expectTypeOf(controller.getView()).toEqualTypeOf<SlideDeckView<Id>>();
    expectTypeOf(controller.getView().slides[0]?.slide).toEqualTypeOf<
      Slide<Id> | undefined
    >();
  });

  it("must be known to requests and configure", () => {
    const typos = () => {
      // @ts-expect-error -- not one of the deck's slides.
      controller.request({ type: "go", id: "harbor" });
      // @ts-expect-error -- not one of the deck's slides.
      controller.configure({ label: "Gallery", slides, current: "harbor" });
    };
    expectTypeOf(typos).toBeFunction();
  });
});
