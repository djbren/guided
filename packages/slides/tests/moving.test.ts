import { describe, expect, it } from "vitest";
import { createSlideDeck } from "../src/index.js";
import type { SlideDeckOptions } from "../src/index.js";

const slides = [
  { id: "a", label: "Alpha" },
  { id: "b", label: "Beta" },
  { id: "c", label: "Gamma" },
];
const make = (options: Partial<SlideDeckOptions> = {}) =>
  createSlideDeck({ slides, ...options });

describe("requests", () => {
  it("returns the target without moving", () => {
    const deck = make();
    expect(deck.request({ type: "next" })).toBe("b");
    expect(deck.request({ type: "go", id: "c" })).toBe("c");
    expect(deck.getState().current).toBe("a");
  });

  it("returns null when the move is unavailable", () => {
    const deck = make();
    expect(deck.request({ type: "previous" })).toBeNull();
    expect(deck.request({ type: "go", id: "a" })).toBeNull();
    expect(deck.request({ type: "go", id: "z" })).toBeNull();
  });

  it("wraps at either end with loop", () => {
    expect(make({ loop: true }).request({ type: "previous" })).toBe("c");
    expect(make({ loop: true, current: "c" }).request({ type: "next" })).toBe(
      "a",
    );
    expect(make({ current: "c" }).request({ type: "next" })).toBeNull();
  });

  it("respects canNext and canPrevious", () => {
    const deck = make({ current: "b", canNext: false, canPrevious: false });
    expect(deck.request({ type: "next" })).toBeNull();
    expect(deck.request({ type: "previous" })).toBeNull();
    expect(deck.getState()).toMatchObject({
      canNext: false,
      canPrevious: false,
    });
  });

  it("offers nothing without a valid current", () => {
    const deck = make({ current: "z" });
    expect(deck.request({ type: "next" })).toBeNull();
    expect(deck.request({ type: "go", id: "a" })).toBe("a");
  });
});

describe("moves", () => {
  it("moves forward and back, reporting whether it moved", () => {
    const deck = make();
    expect(deck.next()).toBe(true);
    expect(deck.getState()).toMatchObject({
      current: "b",
      position: 2,
      canPrevious: true,
      phase: "moving",
      leaving: "a",
      direction: "next",
    });
    deck.settle();
    expect(deck.previous()).toBe(true);
    expect(deck.getState()).toMatchObject({
      current: "a",
      leaving: "b",
      direction: "previous",
    });
  });

  it("keeps the direction of travel when looping", () => {
    const deck = make({ loop: true, current: "c" });
    deck.next();
    expect(deck.getState()).toMatchObject({ current: "a", direction: "next" });
    deck.settle();
    deck.previous();
    expect(deck.getState()).toMatchObject({
      current: "c",
      direction: "previous",
    });
  });

  it("takes the direction from the request when two looping slides are both neighbours", () => {
    const deck = createSlideDeck({
      slides: slides.slice(0, 2),
      loop: true,
      current: "b",
    });
    deck.previous();
    expect(deck.getState().direction).toBe("previous");
    deck.settle();
    deck.next();
    expect(deck.getState().direction).toBe("next");
  });

  it("works out the direction of go from slide order", () => {
    const deck = make();
    deck.go("c");
    expect(deck.getState().direction).toBe("next");
    deck.settle();
    deck.go("a");
    expect(deck.getState().direction).toBe("previous");
  });

  it("does nothing for the current slide or an unavailable move", () => {
    const deck = make();
    const before = deck.getState();
    expect(deck.show("a")).toBe(false);
    expect(deck.show("z")).toBe(false);
    expect(deck.previous()).toBe(false);
    expect(deck.getState()).toBe(before);
  });

  it("settles a running transition before starting the next move", () => {
    const deck = make();
    deck.next();
    deck.next();
    expect(deck.getState()).toMatchObject({
      current: "c",
      phase: "moving",
      leaving: "b",
      direction: "next",
    });
  });

  it("settles to idle", () => {
    const deck = make();
    deck.next();
    deck.settle();
    expect(deck.getState()).toMatchObject({
      phase: "idle",
      leaving: null,
      direction: null,
    });
  });

  it("shows a declared slide from an invalid current without a transition", () => {
    const deck = make({ current: "z" });
    expect(deck.show("b")).toBe(true);
    expect(deck.getState()).toMatchObject({
      validity: "valid",
      current: "b",
      phase: "idle",
      leaving: null,
    });
  });
});

describe("configure", () => {
  it("applies new slides, keeping current when it is still declared", () => {
    const deck = make({ current: "b" });
    deck.configure({ slides: [...slides, { id: "d", label: "Delta" }] });
    expect(deck.getState()).toMatchObject({
      current: "b",
      count: 4,
      validity: "valid",
    });
  });

  it("never replaces a current that is no longer declared", () => {
    const deck = make({ current: "b" });
    deck.configure({ slides: [{ id: "a", label: "Alpha" }] });
    expect(deck.getState()).toMatchObject({
      validity: "invalid-current",
      current: "b",
    });
  });

  it("sets current exactly, without a transition, even when undeclared", () => {
    const deck = make();
    deck.configure({ current: "z" });
    expect(deck.getState()).toMatchObject({
      validity: "invalid-current",
      current: "z",
      phase: "idle",
    });
    deck.configure({ current: "c" });
    expect(deck.getState()).toMatchObject({
      validity: "valid",
      current: "c",
      phase: "idle",
      leaving: null,
    });
  });

  it("settles a running transition", () => {
    const deck = make();
    deck.next();
    deck.configure({ loop: true });
    expect(deck.getState()).toMatchObject({ phase: "idle", leaving: null });
  });

  it("updates availability from loop and the can options", () => {
    const deck = make({ current: "c" });
    deck.configure({ loop: true });
    expect(deck.getState().canNext).toBe(true);
    deck.configure({ canNext: false });
    expect(deck.getState().canNext).toBe(false);
  });
});
