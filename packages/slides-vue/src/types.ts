/** Slot scopes for <SlideDeck>. */
import type {
  Slide,
  SlidePhase,
  SlideDeckValidity,
} from "@brendenchu/slides";

export interface SlideScope {
  readonly slide: Slide;
  /** This slide's one-based position. */
  readonly position: number;
  readonly count: number;
  readonly phase: SlidePhase;
}

export interface SlideDeckEmptyScope {
  readonly validity: SlideDeckValidity;
  readonly diagnostics: readonly string[];
}
