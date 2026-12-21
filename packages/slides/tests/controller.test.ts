// @vitest-environment happy-dom
/**
 * The controller without a framework: a tiny renderer copies its view onto
 * real elements, the way any adapter would, and calls `rendered()`.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { createSlideDeckController } from "../src/index.js";
import type {
  SlideDeckController,
  SlideDeckControllerProps,
  SlideDeckRequest,
  SlideDeckView,
} from "../src/index.js";

const slides = [
  { id: "a", label: "Alpha" },
  { id: "b", label: "Beta" },
  { id: "c", label: "Gamma" },
];
const props: SlideDeckControllerProps = { slides, label: "Gallery" };
const frame = () =>
  new Promise<void>((resolve) => {
    requestAnimationFrame(() => {
      resolve();
    });
  });

function apply(element: Element, attributes: SlideDeckView["rootAttributes"]) {
  for (const [name, value] of Object.entries(attributes)) {
    if (value === undefined || value === false) element.removeAttribute(name);
    else element.setAttribute(name, value === true ? "" : value);
  }
}

/** Copies the view onto the page: one element per slide, with a button. */
function renderInto(
  view: SlideDeckView,
  root: HTMLElement,
  viewport: HTMLElement,
): void {
  root.id = view.rootId;
  viewport.id = view.viewportId;
  apply(root, view.rootAttributes);
  const wanted = new Set(view.slides.map(({ slide }) => slide.id));
  for (const child of [...viewport.children])
    if (!wanted.has(child.getAttribute("data-slides-slide") ?? ""))
      child.remove();
  for (const { slide, attributes } of view.slides) {
    let element = viewport.querySelector(`[data-slides-slide="${slide.id}"]`);
    if (!element) {
      element = document.createElement("div");
      const button = document.createElement("button");
      button.textContent = slide.label;
      element.append(button);
      viewport.append(element);
    }
    apply(element, attributes);
  }
}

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

let active: SlideDeckController[] = [];
afterEach(() => {
  vi.restoreAllMocks();
  for (const controller of active) controller.dispose();
  active = [];
  document.body.replaceChildren();
});

function mount(
  options: Partial<SlideDeckControllerProps> = {},
  onRequest?: (request: SlideDeckRequest, target: string) => void,
) {
  const controller = createSlideDeckController({
    ...props,
    ...options,
    id: "deck",
    ...(onRequest ? { onRequest } : {}),
  });
  active.push(controller);
  const root = document.createElement("section");
  const viewport = document.createElement("div");
  viewport.tabIndex = -1;
  root.append(viewport);
  document.body.append(root);
  const render = () => {
    renderInto(controller.getView(), root, viewport);
    controller.rendered();
  };
  controller.subscribe(render);
  const detach = controller.attach(root, viewport);
  render();
  const shown = () =>
    controller
      .getView()
      .slides.filter(({ phase }) => phase !== "leaving")
      .map(({ slide }) => slide.id);
  return { controller, root, viewport, detach, shown };
}

describe("the view", () => {
  it("describes the deck for a renderer", () => {
    const controller = createSlideDeckController({ ...props, id: "deck" });
    active.push(controller);
    const view = controller.getView();
    expect(view.rootId).toBe("deck");
    expect(view.viewportId).toBe("deck-viewport");
    expect(view.rootAttributes).toMatchObject({
      "aria-roledescription": "carousel",
      "aria-label": "Gallery",
      "data-slides-transition": "fade",
    });
    expect(view.slides).toEqual([
      expect.objectContaining({
        slide: slides[0],
        position: 1,
        count: 3,
        phase: "idle",
      }),
    ]);
    expect(view.slides[0]?.attributes).toMatchObject({
      role: "group",
      "aria-label": "1 of 3",
    });
    expect(view.positionText).toBe("1 of 3");
    expect(view.messages.next).toBe("Next slide");
    expect(view.announcement).toBe("");
  });

  it("stays the same object until something visible changes", () => {
    const controller = createSlideDeckController({ ...props, id: "deck" });
    active.push(controller);
    const before = controller.getView();
    controller.configure({ ...props });
    controller.configure({ ...props, slides: slides.map((s) => ({ ...s })) });
    expect(controller.getView()).toBe(before);
    controller.configure({ ...props, label: "Pictures" });
    expect(controller.getView()).not.toBe(before);
    expect(controller.getView().rootAttributes["aria-label"]).toBe("Pictures");
  });

  it("uses the host's words, with the defaults for any left out", () => {
    const controller = createSlideDeckController({
      ...props,
      id: "deck",
      messages: {
        position: (position, count) =>
          `${String(position)} sur ${String(count)}`,
        next: "Suivante",
      },
    });
    active.push(controller);
    const view = controller.getView();
    expect(view.positionText).toBe("1 sur 3");
    expect(view.messages.next).toBe("Suivante");
    expect(view.messages.previous).toBe("Previous slide");
  });

  it("follows words changed in place", () => {
    const messages: { next?: string } = {};
    const controller = createSlideDeckController({
      ...props,
      id: "deck",
      messages,
    });
    active.push(controller);
    messages.next = "Onward";
    controller.configure({ ...props, messages });
    expect(controller.getView().messages.next).toBe("Onward");
  });

  it("works with no page attached, as on a server", () => {
    const controller = createSlideDeckController({ ...props, id: "deck" });
    active.push(controller);
    controller.request({ type: "next" });
    controller.rendered();
    expect(controller.getView().state.current).toBe("b");
    expect(controller.getView().announcement).toBe("Slide 2 of 3: Beta");
  });
});

describe("requests", () => {
  it("move a deck that owns its current slide, and report them", async () => {
    const onRequest = vi.fn();
    const { controller, shown } = mount({}, onRequest);
    controller.request({ type: "next" });
    expect(onRequest).toHaveBeenCalledWith({ type: "next" }, "b");
    expect(shown()).toEqual(["b"]);
    await frame();
    expect(controller.getView().state.phase).toBe("idle");
  });

  it("only ask when the host owns the current slide", () => {
    const onRequest = vi.fn();
    const { controller, shown } = mount({ current: "a" }, onRequest);
    controller.request({ type: "next" });
    expect(onRequest).toHaveBeenCalledWith({ type: "next" }, "b");
    expect(shown()).toEqual(["a"]);
  });

  it("report nothing when unavailable", () => {
    const onRequest = vi.fn();
    const { controller } = mount({}, onRequest);
    controller.request({ type: "previous" });
    expect(onRequest).not.toHaveBeenCalled();
  });
});

describe("changed props", () => {
  it("leave a running move alone when the slides only look new", () => {
    const { controller } = mount();
    controller.request({ type: "next" });
    controller.configure({ ...props, slides: slides.map((s) => ({ ...s })) });
    expect(controller.getView().state.phase).toBe("moving");
    controller.configure({ ...props, slides: slides.slice(0, 2) });
    expect(controller.getView().state.phase).toBe("idle");
  });
});

describe("the host's current slide", () => {
  it("moves the way the user asked, even across a loop", () => {
    const { controller } = mount({ current: "a", loop: true });
    controller.request({ type: "previous" });
    controller.configure({ ...props, current: "c", loop: true });
    expect(controller.getView().state).toMatchObject({
      current: "c",
      direction: "previous",
    });
  });

  it("moves to a slide set from outside, then settles", async () => {
    const { controller } = mount({ current: "a" });
    controller.configure({ ...props, current: "c" });
    expect(controller.getView().state.current).toBe("c");
    await frame();
    expect(controller.getView().state.phase).toBe("idle");
  });

  it("keeps an undeclared current slide", () => {
    const { controller } = mount({ current: "a" });
    controller.configure({ ...props, current: "z" });
    expect(controller.getView().state.validity).toBe("invalid-current");
  });
});

describe("announcements", () => {
  it("announce the user's moves only", async () => {
    const { controller } = mount({ current: "a" });
    controller.configure({ ...props, current: "b" });
    expect(controller.getView().announcement).toBe("");
    await frame();
    controller.request({ type: "next" });
    controller.configure({ ...props, current: "c" });
    expect(controller.getView().announcement).toBe("Slide 3 of 3: Gamma");
  });
});

describe("the page", () => {
  it("rescues focus from the outgoing slide", async () => {
    const { controller, viewport } = mount();
    viewport.querySelector("button")?.focus();
    controller.request({ type: "next" });
    expect(document.activeElement).toBe(viewport);
    await frame();
  });

  it("leaves focus alone when it is elsewhere", () => {
    const { controller } = mount();
    const outside = document.createElement("button");
    document.body.append(outside);
    outside.focus();
    controller.request({ type: "next" });
    expect(document.activeElement).toBe(outside);
  });

  it("reads the direction when a move starts", () => {
    const { controller } = mount();
    rightToLeft();
    expect(controller.getView().rootAttributes["data-slides-reading"]).toBe(
      undefined,
    );
    controller.request({ type: "next" });
    expect(controller.getView().rootAttributes["data-slides-reading"]).toBe(
      "rtl",
    );
  });

  it("turns keys into requests", () => {
    const onRequest = vi.fn();
    const { viewport } = mount({}, onRequest);
    viewport.dispatchEvent(
      new KeyboardEvent("keydown", { key: "End", bubbles: true }),
    );
    expect(onRequest).toHaveBeenCalledWith({ type: "go", id: "c" }, "c");
  });

  it("stops listening when detached, and listens again when attached", async () => {
    const onRequest = vi.fn();
    const { controller, root, viewport, detach } = mount({}, onRequest);
    const end = () =>
      viewport.dispatchEvent(
        new KeyboardEvent("keydown", { key: "End", bubbles: true }),
      );
    detach();
    end();
    expect(onRequest).not.toHaveBeenCalled();
    controller.attach(root, viewport);
    end();
    expect(onRequest).toHaveBeenCalledTimes(1);
    await frame();
    expect(controller.getView().state.phase).toBe("idle");
  });
});
