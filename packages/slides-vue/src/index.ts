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
export type {
  SlideDeckDirection,
  SlideDeckEmptyState,
  SlideDeckIdleState,
  SlideDeckInvalidCurrentState,
  SlideDeckInvalidSlidesState,
  SlideDeckMessages,
  SlideDeckMovingState,
  SlideDeckOptions,
  SlideDeckAttributes,
  SlideDeckPhase,
  SlideDeckRequest,
  SlidePhase,
  Slide,
  SlideDeckState,
  SlideDeckStore,
  SlideDeckValidity,
  SlideDeckValidState,
} from "@guided-ui/slides";
