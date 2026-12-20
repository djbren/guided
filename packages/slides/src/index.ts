/** Slides' framework-neutral core. Nothing here imports a framework. */
export { createSlideDeck } from "./slide-deck.js";
export { settleAfterMotion } from "./motion.js";
export { attachInput, readsRightToLeft, swipeThreshold } from "./input.js";
export type { SlideDeckInputOptions } from "./input.js";
export {
  announcement,
  defaultMessages,
  rootAttributes,
  slideAttributes,
  slidePhase,
} from "./attributes.js";
export type { SlideDeckAttributes, SlidePhase } from "./attributes.js";
export type * from "./types.js";
