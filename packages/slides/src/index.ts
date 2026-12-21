/** Slides' framework-neutral core. Nothing here imports a framework. */
export { createSlideDeckController } from "./controller.js";
export type {
  SlideDeckController,
  SlideDeckControllerOptions,
  SlideDeckControllerProps,
  SlideDeckView,
  SlideDeckViewSlide,
} from "./controller.js";
export { createSlideDeck } from "./slide-deck.js";
// The attribute builders stay internal: the controller's view carries their
// output (S046).
export { defaultMessages } from "./attributes.js";
export type { SlideDeckAttributes, SlidePhase } from "./attributes.js";
export type * from "./types.js";
