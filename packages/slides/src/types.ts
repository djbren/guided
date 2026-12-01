/** Public contracts for Slides' framework-neutral core. See docs/design.md. */

/** One slide's declaration. */
export interface Slide {
  /** Exact, non-empty, unique ID. `slide`, `empty` and `default` are reserved. */
  readonly id: string;
  /** Non-blank accessible name, used in announcements. */
  readonly label: string;
}

/** A move a control, key or swipe asks for. */
export type SlideDeckRequest =
  | { readonly type: "next" }
  | { readonly type: "previous" }
  | { readonly type: "go"; readonly id: string };

/** `invalid-current` keeps an unknown current; `invalid-slides` exposes no partial list. */
export type SlideDeckValidity =
  "valid" | "empty" | "invalid-current" | "invalid-slides";
export type SlideDeckPhase = "idle" | "moving";
export type SlideDeckDirection = "next" | "previous";

/** Immutable view of a Slides, replaced only when something visible changes. */
export interface SlideDeckState {
  readonly slides: readonly Slide[];
  readonly current: string | null;
  readonly currentSlide: Slide | null;
  /** One-based position of the current slide, or 0. */
  readonly position: number;
  readonly count: number;
  readonly validity: SlideDeckValidity;
  /** Messages explaining an invalid state. */
  readonly diagnostics: readonly string[];
  readonly canNext: boolean;
  readonly canPrevious: boolean;
  readonly phase: SlideDeckPhase;
  /** The outgoing slide while moving. */
  readonly leaving: string | null;
  /** The direction of travel while moving. */
  readonly direction: SlideDeckDirection | null;
}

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
