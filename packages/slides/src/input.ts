/**
 * Browser helper that turns keys and swipes inside a Slides into requests.
 */
import type { SlideDeckRequest, SlideDeckState } from "./types.js";

export interface SlideDeckInputOptions {
  readonly getState: () => SlideDeckState;
  /** Receives each request; the framework package applies the control rules. */
  readonly request: (request: SlideDeckRequest) => void;
  /** Whether swiping is on, read at the start of each swipe. */
  readonly swipe: () => boolean;
}

/** The minimum horizontal travel for a swipe, in CSS pixels. */
export const swipeThreshold = 48;

const editable = '[contenteditable]:not([contenteditable="false"])';
/** Where arrow, Home and End keys belong to the element. */
const keyFields = `input, textarea, select, ${editable}`;
/** Form controls, where a press never starts a swipe. */
const swipeFields = `input, textarea, select, button, ${editable}`;

function within(target: EventTarget | null, selector: string): boolean {
  return target instanceof Element && target.closest(selector) !== null;
}

/** Whether the event is for a deck inside this one, which answers it itself. */
function forInnerDeck(root: HTMLElement, target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  const nearest = target.closest("[data-slides-validity]");
  return nearest !== null && nearest !== root && root.contains(nearest);
}

/** Whether a deck reads right to left, from its computed direction. */
export function readsRightToLeft(root: Element): boolean {
  return getComputedStyle(root).direction === "rtl";
}

/** Attaches key and swipe handling to a Slides' root. Returns a detach function. */
export function attachInput(
  root: HTMLElement,
  options: SlideDeckInputOptions,
): () => void {
  // Moves follow the reading direction: next is to the left in right to left.
  function keydown(event: KeyboardEvent): void {
    // Something inside the slide, such as a tab list, has used this key.
    if (event.defaultPrevented || forInnerDeck(root, event.target)) return;
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (within(event.target, keyFields)) return;
    const { slides } = options.getState();
    const edge = { Home: slides.at(0), End: slides.at(-1) }[event.key];
    const [forward, backward] = readsRightToLeft(root)
      ? ["ArrowLeft", "ArrowRight"]
      : ["ArrowRight", "ArrowLeft"];
    let request: SlideDeckRequest | undefined;
    if (event.key === forward) request = { type: "next" };
    else if (event.key === backward) request = { type: "previous" };
    else if (edge) request = { type: "go", id: edge.id };
    if (!request) return;
    event.preventDefault();
    options.request(request);
  }

  let start: { id: number; x: number; y: number } | undefined;
  function pointerdown(event: PointerEvent): void {
    start =
      options.swipe() &&
      !within(event.target, swipeFields) &&
      !forInnerDeck(root, event.target)
        ? { id: event.pointerId, x: event.clientX, y: event.clientY }
        : undefined;
  }
  function pointerup(event: PointerEvent): void {
    const from = start;
    start = undefined;
    if (!from || from.id !== event.pointerId) return;
    const dx = event.clientX - from.x;
    const dy = event.clientY - from.y;
    if (Math.abs(dx) < swipeThreshold || Math.abs(dx) <= Math.abs(dy)) return;
    const forward = readsRightToLeft(root) ? dx > 0 : dx < 0;
    options.request({ type: forward ? "next" : "previous" });
  }
  function pointercancel(): void {
    start = undefined;
  }

  root.addEventListener("keydown", keydown);
  root.addEventListener("pointerdown", pointerdown);
  root.addEventListener("pointerup", pointerup);
  root.addEventListener("pointercancel", pointercancel);
  return () => {
    root.removeEventListener("keydown", keydown);
    root.removeEventListener("pointerdown", pointerdown);
    root.removeEventListener("pointerup", pointerup);
    root.removeEventListener("pointercancel", pointercancel);
  };
}
