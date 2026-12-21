/**
 * Markup every framework package renders the same way: the WAI-ARIA carousel
 * attributes and Slides' `data-slides-*` hooks.
 */
import type { SlideDeckMessages, SlideDeckState } from "./types.js";

/** The words used for any the host leaves out. */
export const defaultMessages: SlideDeckMessages = Object.freeze({
  carousel: "carousel",
  slide: "slide",
  position: (position: number, count: number) =>
    `${String(position)} of ${String(count)}`,
  announcement: (slide, position, count) =>
    `Slide ${String(position)} of ${String(count)}: ${slide.label}`,
  previous: "Previous slide",
  next: "Next slide",
} satisfies SlideDeckMessages);

/** Attributes to spread onto an element; undefined means omit. */
export type SlideDeckAttributes = Readonly<
  Record<string, string | boolean | undefined>
>;

/** Per-slide phase: entering or leaving while moving, otherwise idle. */
export type SlidePhase = "entering" | "leaving" | "idle";

export function slidePhase<Id extends string>(
  state: SlideDeckState<Id>,
  id: NoInfer<Id>,
): SlidePhase {
  if (state.phase === "idle") return "idle";
  return id === state.leaving ? "leaving" : "entering";
}

/** For the root, a labelled section: it is a region without an explicit role. */
export function rootAttributes(
  state: SlideDeckState,
  options: {
    readonly label: string;
    readonly transition: string;
    readonly messages?: Partial<SlideDeckMessages> | undefined;
    /** Whether the deck reads right to left, at this move; `slide` mirrors with it. */
    readonly rightToLeft?: boolean;
  },
): SlideDeckAttributes {
  return {
    "aria-roledescription":
      options.messages?.carousel ?? defaultMessages.carousel,
    "aria-label": options.label,
    "data-slides-transition": options.transition,
    "data-slides-validity": state.validity,
    "data-direction": state.direction ?? undefined,
    "data-slides-reading": options.rightToLeft ? "rtl" : undefined,
  };
}

/** For a mounted slide: a group labelled with its position. */
export function slideAttributes<Id extends string>(
  state: SlideDeckState<Id>,
  id: NoInfer<Id>,
  messages: Partial<SlideDeckMessages> = {},
): SlideDeckAttributes {
  const words = { ...defaultMessages, ...messages };
  const phase = slidePhase(state, id);
  const position = state.slides.findIndex((slide) => slide.id === id) + 1;
  return {
    role: "group",
    "aria-roledescription": words.slide,
    "aria-label": words.position(position, state.count),
    "aria-hidden": phase === "leaving" ? "true" : undefined,
    inert: phase === "leaving" ? true : undefined,
    "data-slides-slide": id,
    "data-slides-phase": phase === "idle" ? undefined : phase,
  };
}

/** The live announcement for the current slide. */
export function announcement(
  state: SlideDeckState,
  messages: Partial<SlideDeckMessages> = {},
): string {
  const words = { ...defaultMessages, ...messages };
  const slide = state.currentSlide;
  return slide ? words.announcement(slide, state.position, state.count) : "";
}
