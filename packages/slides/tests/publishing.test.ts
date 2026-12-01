import { expect, it } from "vitest";
import { createSlideDeck } from "../src/index.js";

const slides = [
  { id: "a", label: "Alpha" },
  { id: "b", label: "Beta" },
];

it("notifies synchronously once per visible change", () => {
  const deck = createSlideDeck({ slides });
  const seen: (string | null)[] = [];
  deck.subscribe(() => seen.push(deck.getState().current));
  deck.next();
  deck.settle();
  deck.settle();
  expect(seen).toEqual(["b", "b"]);
});

it("keeps state identity when nothing visible changes", () => {
  const deck = createSlideDeck({ slides });
  const before = deck.getState();
  deck.configure({ slides: slides.map((slide) => ({ ...slide })) });
  deck.settle();
  expect(deck.getState()).toBe(before);
});

it("stops notifying after unsubscribe", () => {
  const deck = createSlideDeck({ slides });
  let calls = 0;
  const unsubscribe = deck.subscribe(() => calls++);
  unsubscribe();
  deck.next();
  expect(calls).toBe(0);
});

it("goes inert after dispose, with reads still safe", () => {
  const deck = createSlideDeck({ slides });
  let calls = 0;
  deck.subscribe(() => calls++);
  deck.dispose();
  deck.dispose();
  expect(deck.next()).toBe(false);
  expect(deck.request({ type: "next" })).toBeNull();
  deck.configure({ loop: true });
  expect(deck.getState().current).toBe("a");
  expect(calls).toBe(0);
});

it("has methods that are safe to destructure", () => {
  const { next, getState } = createSlideDeck({ slides });
  next();
  expect(getState().current).toBe("b");
});
