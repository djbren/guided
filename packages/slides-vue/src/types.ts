/** Slot scopes for <SlideDeck>. */
import type { Slide, SlidePhase, SlideDeckValidity } from "@guided-ui/slides";

export interface SlideScope<Id extends string = string> {
  readonly slide: Slide<Id>;
  /** This slide's one-based position. */
  readonly position: number;
  readonly count: number;
  readonly phase: SlidePhase;
}

export interface SlideDeckEmptyScope {
  readonly validity: SlideDeckValidity;
  readonly diagnostics: readonly string[];
}
