import { expect, it } from "vitest";
// The builders are internal: the controller renders through its view (S046).
import {
  announcement,
  defaultMessages,
  rootAttributes,
  slideAttributes,
  slidePhase,
} from "../src/attributes.js";
import { createSlideDeck } from "../src/index.js";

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

it("holds English words for the buttons", () => {
  expect(defaultMessages).toMatchObject({
    previous: "Previous slide",
    next: "Next slide",
  });
});

it("uses the host's words, and the default for any left out", () => {
  const deck = createSlideDeck({ slides });
  const messages = {
    carousel: "carrousel",
    position: (position: number, count: number) =>
      `${String(position)} sur ${String(count)}`,
  };
  const state = deck.getState();
  expect(
    rootAttributes(state, { label: "Galerie", transition: "fade", messages })[
      "aria-roledescription"
    ],
  ).toBe("carrousel");
  expect(slideAttributes(state, "b", messages)).toMatchObject({
    "aria-roledescription": "slide",
    "aria-label": "2 sur 2",
  });
  expect(announcement(state, messages)).toBe("Slide 1 of 2: Alpha");
  expect(
    announcement(state, {
      announcement: (slide, position, count) =>
        `${slide.label}, ${String(position)}/${String(count)}`,
    }),
  ).toBe("Alpha, 1/2");
});

it("marks a deck that reads right to left", () => {
  const options = { label: "Gallery", transition: "slide" };
  const state = createSlideDeck({ slides }).getState();
  const reading = (rightToLeft: boolean) =>
    rootAttributes(state, { ...options, rightToLeft })["data-slides-reading"];
  expect(reading(true)).toBe("rtl");
  expect(reading(false)).toBeUndefined();
});
