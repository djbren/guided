/**
 * Markup every framework package renders the same way: the WAI-ARIA carousel
 * attributes and Slides' `data-slides-*` hooks. See docs/design.md,
 * "Accessibility" and "Styling".
 */
import type { SlideDeckState } from "./types.js";

/** Attributes to spread onto an element; undefined means omit. */
export type SlideDeckAttributes = Readonly<
  Record<string, string | boolean | undefined>
>;

/** Per-slide phase: entering or leaving while moving, otherwise idle. */
export type SlidePhase = "entering" | "leaving" | "idle";

export function slidePhase(state: SlideDeckState, id: string): SlidePhase {
  if (state.phase === "idle") return "idle";
  return id === state.leaving ? "leaving" : "entering";
}

/** For the root, a labelled section: it is a region without an explicit role. */
export function rootAttributes(
  state: SlideDeckState,
  options: { readonly label: string; readonly transition: string },
): SlideDeckAttributes {
  return {
    "aria-roledescription": "carousel",
    "aria-label": options.label,
    "data-slides-transition": options.transition,
    "data-slides-validity": state.validity,
    "data-direction": state.direction ?? undefined,
  };
}

/** For a mounted slide: a group labelled "n of m" (S030). */
export function slideAttributes(
  state: SlideDeckState,
  id: string,
): SlideDeckAttributes {
  const phase = slidePhase(state, id);
  const position = state.slides.findIndex((slide) => slide.id === id) + 1;
  return {
    role: "group",
    "aria-roledescription": "slide",
    "aria-label": `${String(position)} of ${String(state.count)}`,
    "aria-hidden": phase === "leaving" ? "true" : undefined,
    inert: phase === "leaving" ? true : undefined,
    "data-slides-slide": id,
    "data-slides-phase": phase === "idle" ? undefined : phase,
  };
}

/** The live announcement for the current slide (S030, S031). */
export function announcement(state: SlideDeckState): string {
  const slide = state.currentSlide;
  return slide
    ? `Slide ${String(state.position)} of ${String(state.count)}: ${slide.label}`
    : "";
}
