/** Public contracts for Slides' framework-neutral core. */

/** One slide's declaration. */
export interface Slide {
  /** Exact, non-empty, unique ID. `slide`, `empty` and `default` are reserved. */
  readonly id: string;
  /** Non-blank accessible name, used in announcements. */
  readonly label: string;
}

/** The words Slides writes or has read aloud. */
export interface SlideDeckMessages {
  /** What a screen reader calls the deck. Default "carousel". */
  readonly carousel: string;
  /** What a screen reader calls each slide. Default "slide". */
  readonly slide: string;
  /** The visible position and each slide's name. Default "2 of 5". */
  readonly position: (position: number, count: number) => string;
  /** Read aloud after the user moves. Default "Slide 2 of 5: label". */
  readonly announcement: (
    slide: Slide,
    position: number,
    count: number,
  ) => string;
  /** The button that moves back. Default "Previous slide". */
  readonly previous: string;
  /** The button that moves on. Default "Next slide". */
  readonly next: string;
}

/** A move a control, key or swipe asks for. */
export type SlideDeckRequest =
  | { readonly type: "next" }
  | { readonly type: "previous" }
  | { readonly type: "go"; readonly id: string };

/** Fields every state shares. */
interface SlideDeckStateBase {
  readonly slides: readonly Slide[];
  /** Messages explaining an invalid state. */
  readonly diagnostics: readonly string[];
}

/** A declared slide is shown. */
interface SlideDeckShownState extends SlideDeckStateBase {
  readonly validity: "valid";
  readonly current: string;
  readonly currentSlide: Slide;
  /** One-based position of the current slide. */
  readonly position: number;
  readonly count: number;
  readonly canNext: boolean;
  readonly canPrevious: boolean;
}

/** A slide is shown and no transition is running. */
export interface SlideDeckIdleState extends SlideDeckShownState {
  readonly phase: "idle";
  readonly leaving: null;
  readonly direction: null;
}

/** A transition to the current slide is running. */
export interface SlideDeckMovingState extends SlideDeckShownState {
  readonly phase: "moving";
  /** The outgoing slide. */
  readonly leaving: string;
  /** The direction of travel. */
  readonly direction: "next" | "previous";
}

export type SlideDeckValidState = SlideDeckIdleState | SlideDeckMovingState;

/** No slide is shown, so there is nothing to move from. */
interface SlideDeckUnshownState extends SlideDeckStateBase {
  readonly currentSlide: null;
  readonly position: 0;
  readonly canNext: false;
  readonly canPrevious: false;
  readonly phase: "idle";
  readonly leaving: null;
  readonly direction: null;
}

/** The current slide is not declared; it is kept, never replaced. */
export interface SlideDeckInvalidCurrentState extends SlideDeckUnshownState {
  readonly validity: "invalid-current";
  readonly current: string | null;
  readonly count: number;
}

/** There are no slides and no current one. */
export interface SlideDeckEmptyState extends SlideDeckUnshownState {
  readonly validity: "empty";
  readonly current: null;
  readonly count: 0;
}

/** The declarations are invalid; no partial list is exposed. */
export interface SlideDeckInvalidSlidesState extends SlideDeckUnshownState {
  readonly validity: "invalid-slides";
  readonly current: string | null;
  readonly count: 0;
}

/**
 * Immutable view of a deck, replaced only when something visible changes.
 * Checking `validity` or `phase` narrows the fields that are fixed with it.
 */
export type SlideDeckState =
  | SlideDeckValidState
  | SlideDeckInvalidCurrentState
  | SlideDeckEmptyState
  | SlideDeckInvalidSlidesState;

/** `invalid-current` keeps an unknown current; `invalid-slides` exposes no partial list. */
export type SlideDeckValidity = SlideDeckState["validity"];
export type SlideDeckPhase = SlideDeckState["phase"];
export type SlideDeckDirection = SlideDeckMovingState["direction"];

export interface SlideDeckOptions {
  readonly slides: readonly Slide[];
  /** The shown slide. Omitted means the first slide. */
  readonly current?: string | null;
  /** Wrap from the last slide to the first and back. Default false. */
  readonly loop?: boolean;
  /** Further limit forward movement. Default true. */
  readonly canNext?: boolean;
  /** Further limit backward movement. Default true. */
  readonly canPrevious?: boolean;
}

/** A running Slides store. Methods are safe to destructure. */
export interface SlideDeckStore {
  readonly getState: () => SlideDeckState;
  /** Notifies synchronously after each visible change; returns an unsubscribe function. */
  readonly subscribe: (listener: () => void) => () => void;
  /**
   * Applies changed options, settling any running transition. A `current` is
   * set exactly, without a transition, even when it is not declared.
   */
  readonly configure: (options: Partial<SlideDeckOptions>) => void;
  /** The slide a request would show, or null when unavailable. Never moves. */
  readonly request: (request: SlideDeckRequest) => string | null;
  /** Moves to a declared slide; returns whether it moved. */
  readonly show: (id: string) => boolean;
  readonly next: () => boolean;
  readonly previous: () => boolean;
  readonly go: (id: string) => boolean;
  /** Ends the running transition. */
  readonly settle: () => void;
  readonly dispose: () => void;
}
