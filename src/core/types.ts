/** Public contracts for Flow's framework-neutral engine. See docs/design.md. */

/** One step in a journey, in declaration order. */
export interface FlowStep {
  /** Stable, non-empty, unique ID supplied by the host. */
  readonly id: string;
  /**
   * Synchronous, side-effect-free predicate reading host state. Omitted means
   * always eligible. It must not depend on later steps.
   */
  readonly eligible?: () => boolean;
}

/** The host's verdict on the step being left. */
export type FlowValidation =
  | { readonly valid: true }
  | { readonly valid: false; readonly issues?: unknown };

/** Fixed configuration for one journey. */
export interface FlowOptions {
  /** Identifies the journey in snapshots. */
  readonly id: string;
  /** Changes whenever the host changes the step definitions. */
  readonly revision: string;
  /** The ordered steps; copied once. */
  readonly steps: readonly FlowStep[];
  /** Checks the current step before moving forward. Omitted means valid. */
  readonly validate?: (
    stepId: string,
  ) => FlowValidation | Promise<FlowValidation>;
  /** Persists the host's data for the step being left. Omitted means nothing to save. */
  readonly save?: (stepId: string) => void | Promise<void>;
}

/** `active` while a step is current, `complete` when done, `empty` when no step applies. */
export type FlowStatus = "active" | "complete" | "empty";

/** The callback phase of the running transition, if any. */
export type FlowPending = "validating" | "saving" | null;

/** Immutable view of a journey, replaced only when something visible changes. */
export interface FlowState {
  readonly status: FlowStatus;
  readonly pending: FlowPending;
  /** The current step ID, or null when complete or empty. */
  readonly current: string | null;
  /** Completed step IDs in declaration order. */
  readonly completed: readonly string[];
  /** One-based position of the current step among eligible steps, or 0. */
  readonly position: number;
  /** Number of eligible steps at the last evaluation. */
  readonly count: number;
  readonly canNext: boolean;
  readonly canBack: boolean;
  readonly disposed: boolean;
}

/** Serializable progress; the host owns storage. */
export interface FlowSnapshot {
  readonly schema: 1;
  readonly flow: string;
  readonly revision: string;
  readonly current: string | null;
  readonly completed: readonly string[];
}

/** Outcomes shared by every action. */
export type FlowBusyOutcome =
  { readonly status: "in-progress" } | { readonly status: "disposed" };

/** The outcome of `next()`. */
export type FlowNextOutcome =
  | FlowBusyOutcome
  | { readonly status: "advanced" }
  | { readonly status: "completed" }
  | { readonly status: "blocked"; readonly issues?: unknown }
  | { readonly status: "validation-error"; readonly error: unknown }
  | { readonly status: "save-error"; readonly error: unknown }
  | {
      readonly status: "eligibility-error";
      readonly stepId: string;
      readonly error: unknown;
    }
  | { readonly status: "no-applicable-steps" }
  | { readonly status: "unavailable" };

/** The outcome of `back()` and `goTo()`. */
export type FlowMoveOutcome =
  | FlowBusyOutcome
  | { readonly status: "moved" }
  | { readonly status: "unavailable" };

/** Why a snapshot could not be restored. */
export type FlowIncompatibility =
  "malformed" | "schema" | "flow" | "revision" | "unknown-step";

/** The outcome of `restore()`. */
export type FlowRestoreOutcome =
  | FlowBusyOutcome
  | { readonly status: "restored" }
  | { readonly status: "incompatible"; readonly reason: FlowIncompatibility }
  | {
      readonly status: "eligibility-error";
      readonly stepId: string;
      readonly error: unknown;
    };

/** A running journey. Methods are safe to destructure. */
export interface Flow {
  readonly getState: () => FlowState;
  /** Notifies synchronously after each change; returns an unsubscribe function. */
  readonly subscribe: (listener: () => void) => () => void;
  readonly next: () => Promise<FlowNextOutcome>;
  readonly back: () => FlowMoveOutcome;
  readonly goTo: (stepId: string) => FlowMoveOutcome;
  readonly canGoTo: (stepId: string) => boolean;
  readonly snapshot: () => FlowSnapshot;
  readonly restore: (snapshot: unknown) => FlowRestoreOutcome;
  readonly dispose: () => void;
}
