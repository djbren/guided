/**
 * Slides' Vue components (`@brendenchu/slides-vue`). `<SlideDeck>` and
 * `<SlideControls>` arrive with the first version.
 *
 * The core's types are re-exported by name so Vue users install only this
 * package. A wildcard would be bundled into `export *`, advertising core
 * runtime exports this package does not have.
 */
export type {
  SlideDeck,
  SlideDeckDirection,
  SlideDeckOptions,
  SlideDeckPhase,
  SlideDeckRequest,
  Slide,
  SlideDeckState,
  SlideDeckValidity,
} from "@brendenchu/slides";
