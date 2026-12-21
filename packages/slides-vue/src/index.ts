/**
 * Slides' Vue components (`@guided-ui/slides-vue`).
 *
 * The core's types are re-exported by name so Vue users install only this
 * package. A wildcard would be bundled into `export *`, advertising core
 * runtime exports this package does not have.
 */
export { default as SlideDeck } from "./SlideDeck.vue";
export { default as SlideControls } from "./SlideControls.vue";
export type { SlideDeckEmptyScope, SlideScope } from "./types.js";
// Only the core types this package's props, events and slots use (S046); the
// store's and state's types come with the core.
export type {
  Slide,
  SlideDeckMessages,
  SlideDeckValidity,
  SlidePhase,
} from "@guided-ui/slides";
