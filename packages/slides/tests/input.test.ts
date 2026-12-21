// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
// Internal: the controller attaches input.
import { attachInput } from "../src/input.js";
import { createSlideDeck } from "../src/index.js";
import type { SlideDeckRequest } from "../src/index.js";

const slides = [
  { id: "a", label: "Alpha" },
  { id: "b", label: "Beta" },
  { id: "c", label: "Gamma" },
];

function setup(swipe = true) {
  const root = document.createElement("section");
  root.innerHTML =
    '<p tabindex="0">Text</p><input type="text"><input type="range"><textarea></textarea><select></select><div contenteditable="true"></div><button>Go</button>';
  document.body.append(root);
  const deck = createSlideDeck({ slides, current: "b" });
  const requests: SlideDeckRequest[] = [];
  const detach = attachInput(root, {
    getState: deck.getState,
    request: (input) => requests.push(input),
    swipe: () => swipe,
  });
  return { root, requests, detach };
}
function key(target: Element, name: string, extra: KeyboardEventInit = {}) {
  const event = new KeyboardEvent("keydown", {
    key: name,
    bubbles: true,
    cancelable: true,
    ...extra,
  });
  target.dispatchEvent(event);
  return event;
}
function pointer(target: Element, type: string, x: number, y: number) {
  target.dispatchEvent(
    new PointerEvent(type, {
      clientX: x,
      clientY: y,
      pointerId: 1,
      bubbles: true,
    }),
  );
}
function swipe(target: Element, dx: number, dy = 0) {
  pointer(target, "pointerdown", 100, 100);
  pointer(target, "pointerup", 100 + dx, 100 + dy);
}

function find(root: Element, selector: string): Element {
  const found = root.querySelector(selector);
  if (!found) throw new Error(`No ${selector} in the fixture.`);
  return found;
}

afterEach(() => {
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

/** happy-dom always computes left to right, so right to left is stubbed. */
function rightToLeft() {
  const computed = window.getComputedStyle.bind(window);
  vi.spyOn(window, "getComputedStyle").mockImplementation((element) => {
    const style = computed(element);
    return new Proxy(style, {
      get: (target, name) =>
        name === "direction" ? "rtl" : Reflect.get(target, name, target),
    });
  });
}

describe("keys", () => {
  it("maps Left, Right, Home and End to requests and prevents their default", () => {
    const { root, requests } = setup();
    const text = find(root, "p");
    expect(key(text, "ArrowRight").defaultPrevented).toBe(true);
    key(text, "ArrowLeft");
    key(text, "Home");
    key(text, "End");
    expect(requests).toEqual([
      { type: "next" },
      { type: "previous" },
      { type: "go", id: "a" },
      { type: "go", id: "c" },
    ]);
  });

  it.each([
    'input[type="text"]',
    'input[type="range"]',
    "textarea",
    "select",
    "[contenteditable]",
  ])("ignores keys while focus is in %s", (selector) => {
    const { root, requests } = setup();
    const event = key(find(root, selector), "ArrowRight");
    expect(requests).toEqual([]);
    expect(event.defaultPrevented).toBe(false);
  });

  it("handles keys while focus is on a button inside a slide", () => {
    const { root, requests } = setup();
    key(find(root, "button"), "ArrowRight");
    expect(requests).toEqual([{ type: "next" }]);
  });

  it("ignores keys pressed with a modifier, and other keys", () => {
    const { root, requests } = setup();
    key(root, "ArrowRight", { altKey: true });
    key(root, "ArrowRight", { ctrlKey: true });
    key(root, "ArrowRight", { metaKey: true });
    key(root, "ArrowDown");
    expect(requests).toEqual([]);
  });

  it("stops after detaching", () => {
    const { root, requests, detach } = setup();
    detach();
    key(root, "ArrowRight");
    swipe(root, -80);
    expect(requests).toEqual([]);
  });
});

describe("swipes", () => {
  it("requests next for a leftward swipe and previous for a rightward one", () => {
    const { root, requests } = setup();
    swipe(root, -48);
    swipe(root, 60);
    expect(requests).toEqual([{ type: "next" }, { type: "previous" }]);
  });

  it("ignores short, mostly vertical or form-control swipes", () => {
    const { root, requests } = setup();
    swipe(root, -47);
    swipe(root, -60, 80);
    swipe(find(root, 'input[type="range"]'), -80);
    swipe(find(root, "button"), -80);
    expect(requests).toEqual([]);
  });

  it("ignores cancelled swipes", () => {
    const { root, requests } = setup();
    pointer(root, "pointerdown", 100, 100);
    pointer(root, "pointercancel", 100, 100);
    pointer(root, "pointerup", 0, 100);
    expect(requests).toEqual([]);
  });

  it("does nothing while swiping is off", () => {
    const { root, requests } = setup(false);
    swipe(root, -80);
    expect(requests).toEqual([]);
  });
});

describe("right to left", () => {
  it("maps Left to next and Right to previous; Home and End are unchanged", () => {
    rightToLeft();
    const { root, requests } = setup();
    for (const name of ["ArrowLeft", "ArrowRight", "Home", "End"])
      key(root, name);
    expect(requests).toEqual([
      { type: "next" },
      { type: "previous" },
      { type: "go", id: "a" },
      { type: "go", id: "c" },
    ]);
  });

  it("requests next for a rightward swipe and previous for a leftward one", () => {
    rightToLeft();
    const { root, requests } = setup();
    swipe(root, 48);
    swipe(root, -60);
    expect(requests).toEqual([{ type: "next" }, { type: "previous" }]);
  });
});
