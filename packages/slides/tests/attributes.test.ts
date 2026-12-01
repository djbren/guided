import { expect, it } from "vitest";
import {
  announcement,
  createSlideDeck,
  rootAttributes,
  slideAttributes,
  slidePhase,
} from "../src/index.js";

const slides = [
  { id: "a", label: "Alpha" },
  { id: "b", label: "Beta" },
];

it("describes the root as a labelled carousel", () => {
  const deck = createSlideDeck({ slides });
  expect(
    rootAttributes(deck.getState(), { label: "Gallery", transition: "fade" }),
  ).toEqual({
    "aria-roledescription": "carousel",
    "aria-label": "Gallery",
    "data-slides-transition": "fade",
    "data-slides-validity": "valid",
    "data-direction": undefined,
  });
  deck.next();
  expect(
    rootAttributes(deck.getState(), { label: "Gallery", transition: "fade" })[
      "data-direction"
    ],
  ).toBe("next");
});

it("labels slides n of m and hides the outgoing slide", () => {
  const deck = createSlideDeck({ slides });
  expect(slideAttributes(deck.getState(), "a")).toEqual({
    role: "group",
    "aria-roledescription": "slide",
    "aria-label": "1 of 2",
    "aria-hidden": undefined,
    inert: undefined,
    "data-slides-slide": "a",
    "data-slides-phase": undefined,
  });
  deck.next();
  const state = deck.getState();
  expect(slidePhase(state, "a")).toBe("leaving");
  expect(slidePhase(state, "b")).toBe("entering");
  expect(slideAttributes(state, "a")).toMatchObject({
    "aria-hidden": "true",
    inert: true,
    "data-slides-phase": "leaving",
  });
  expect(slideAttributes(state, "b")["data-slides-phase"]).toBe("entering");
});

it("announces the current slide", () => {
  const deck = createSlideDeck({ slides, current: "b" });
  expect(announcement(deck.getState())).toBe("Slide 2 of 2: Beta");
  expect(announcement(createSlideDeck({ slides: [] }).getState())).toBe("");
});
