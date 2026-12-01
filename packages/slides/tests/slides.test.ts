import { describe, expect, it } from "vitest";
import { createSlideDeck } from "../src/index.js";

const slides = [
  { id: "a", label: "Alpha" },
  { id: "b", label: "Beta" },
  { id: "c", label: "Gamma" },
];

describe("slide declarations", () => {
  it("shows the first slide when no current is given", () => {
    const state = createSlideDeck({ slides }).getState();
    expect(state).toMatchObject({
      validity: "valid",
      current: "a",
      currentSlide: { id: "a", label: "Alpha" },
      position: 1,
      count: 3,
      canNext: true,
      canPrevious: false,
      phase: "idle",
      leaving: null,
      direction: null,
      diagnostics: [],
    });
  });

  it("copies and freezes the declarations", () => {
    const input = slides.map((slide) => ({ ...slide }));
    const state = createSlideDeck({ slides: input }).getState();
    const [first] = input;
    if (first) first.label = "Changed";
    expect(state.slides[0]?.label).toBe("Alpha");
    expect(Object.isFrozen(state)).toBe(true);
    expect(Object.isFrozen(state.slides)).toBe(true);
    expect(Object.isFrozen(state.slides[0])).toBe(true);
  });

  it("starts at a given current", () => {
    const state = createSlideDeck({ slides, current: "c" }).getState();
    expect(state).toMatchObject({ current: "c", position: 3 });
  });

  it("is empty without slides", () => {
    const state = createSlideDeck({ slides: [] }).getState();
    expect(state).toMatchObject({
      validity: "empty",
      current: null,
      currentSlide: null,
      position: 0,
      count: 0,
      canNext: false,
      canPrevious: false,
    });
  });

  it("keeps an unknown current rather than replacing it", () => {
    const state = createSlideDeck({ slides, current: "z" }).getState();
    expect(state).toMatchObject({
      validity: "invalid-current",
      current: "z",
      currentSlide: null,
      position: 0,
      canNext: false,
      canPrevious: false,
    });
    expect(state.diagnostics).toHaveLength(1);
  });

  it("treats a null current as invalid when there are slides", () => {
    expect(createSlideDeck({ slides, current: null }).getState().validity).toBe(
      "invalid-current",
    );
  });

  it.each([
    ["a non-array", "nope"],
    ["a missing label", [{ id: "a" }]],
    ["an empty ID", [{ id: "", label: "A" }]],
    ["a blank label", [{ id: "a", label: "  " }]],
    [
      "duplicate IDs",
      [
        { id: "a", label: "A" },
        { id: "a", label: "B" },
      ],
    ],
    ["the reserved ID slide", [{ id: "slide", label: "A" }]],
    ["the reserved ID empty", [{ id: "empty", label: "A" }]],
    ["the reserved ID default", [{ id: "default", label: "A" }]],
  ])("reports %s as invalid slides with no partial list", (_name, input) => {
    const state = createSlideDeck({ slides: input as never }).getState();
    expect(state.validity).toBe("invalid-slides");
    expect(state.slides).toEqual([]);
    expect(state.current).toBeNull();
    expect(state.diagnostics.length).toBeGreaterThan(0);
  });

  it("never trims IDs", () => {
    const state = createSlideDeck({
      slides: [{ id: " a", label: "A" }],
    }).getState();
    expect(state.current).toBe(" a");
  });
});
