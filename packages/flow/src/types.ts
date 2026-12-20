/** Public contracts for Flow's framework-neutral engine. */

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

/**
 * The platform's `AbortSignal` where its types are loaded, and the part Flow
 * relies on elsewhere, so the types need no DOM or Node library.
 */
export type FlowSignal = typeof globalThis extends {
  AbortSignal: { prototype: infer Signal };
}
  ? Signal
  : {
      readonly aborted: boolean;
      readonly addEventListener: (type: "abort", listener: () => void) => void;
    };

/** What `validate` and `save` receive besides the step. */
export interface FlowCallbackContext {
  /** Aborts when the host cancels the move or disposes the journey. */
  readonly signal: FlowSignal;
}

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
    context: FlowCallbackContext,
  ) => FlowValidation | Promise<FlowValidation>;
  /** Persists the host's data for the step being left. Omitted means nothing to save. */
  readonly save?: (
    stepId: string,
    context: FlowCallbackContext,
  ) => void | Promise<void>;
}

/** Fields every state shares. */
interface FlowStateBase {
  /** Completed step IDs in declaration order. */
  readonly completed: readonly string[];
  readonly disposed: boolean;
}

/** A step is current. */
export interface FlowActiveState extends FlowStateBase {
  readonly status: "active";
  /** The callback phase of the running transition, if any. */
  readonly pending: "validating" | "saving" | null;
  readonly current: string;
  /** One-based position of the current step among eligible steps. */
  readonly position: number;
  /** Number of eligible steps at the last evaluation. */
  readonly count: number;
  /** A step is current, and nothing is pending or disposed. */
  readonly canNext: boolean;
  readonly canBack: boolean;
}

/** Every eligible step is complete; there is at least one. */
export interface FlowCompleteState extends FlowStateBase {
  readonly status: "complete";
  readonly pending: null;
  readonly current: null;
  readonly position: 0;
  readonly count: number;
  readonly canNext: false;
  /** Reopens the last step; false only once disposed. */
  readonly canBack: boolean;
}

/** No step applies. `next()` resumes once one does. */
export interface FlowEmptyState extends FlowStateBase {
  readonly status: "empty";
  readonly pending: null;
  readonly current: null;
  readonly position: 0;
  readonly count: 0;
  readonly canNext: false;
  readonly canBack: false;
}

/**
 * Immutable view of a journey, replaced only when something visible changes.
 * Checking `status` narrows the fields that are fixed in that status.
 */
export type FlowState = FlowActiveState | FlowCompleteState | FlowEmptyState;

/** `active` while a step is current, `complete` when done, `empty` when no step applies. */
export type FlowStatus = FlowState["status"];

/** The callback phase of the running transition, if any. */
export type FlowPending = FlowActiveState["pending"];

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
  | { readonly status: "cancelled" }
  | { readonly status: "unavailable" };

/** The outcome of `cancel()`. */
export type FlowCancelOutcome =
  | FlowBusyOutcome
  | { readonly status: "cancelled" }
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
  /**
   * Stops waiting for a running `validate` or `save` and stays on the step.
   * The callback's signal aborts; work it ignores the signal for may still end.
   */
  readonly cancel: () => FlowCancelOutcome;
  readonly back: () => FlowMoveOutcome;
  readonly goTo: (stepId: string) => FlowMoveOutcome;
  readonly canGoTo: (stepId: string) => boolean;
  readonly snapshot: () => FlowSnapshot;
  readonly restore: (snapshot: unknown) => FlowRestoreOutcome;
  readonly dispose: () => void;
}
