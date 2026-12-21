/** Public contracts for Flow's framework-neutral engine. */

/** One step in a journey, in declaration order. */
export interface FlowStep<Id extends string = string> {
  /** Stable, non-empty, unique ID supplied by the host. */
  readonly id: Id;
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

/**
 * Fixed configuration for one journey. `Id` is the union of its step IDs,
 * inferred from inline steps; steps built at run time give `string`.
 */
export interface FlowOptions<Id extends string = string> {
  /** Identifies the journey in snapshots. */
  readonly id: string;
  /** Changes whenever the host changes the step definitions. */
  readonly revision: string;
  /** The ordered steps; copied once. */
  readonly steps: readonly FlowStep<Id>[];
  /** Checks the current step before moving forward. Omitted means valid. */
  readonly validate?: (
    stepId: Id,
    context: FlowCallbackContext,
  ) => FlowValidation | Promise<FlowValidation>;
  /** Persists the host's data for the step being left. Omitted means nothing to save. */
  readonly save?: (
    stepId: Id,
    context: FlowCallbackContext,
  ) => void | Promise<void>;
}

/** Fields every state shares. */
interface FlowStateBase<Id extends string> {
  /** Completed step IDs in declaration order. */
  readonly completed: readonly Id[];
  readonly disposed: boolean;
}

/** A step is current. */
export interface FlowActiveState<
  Id extends string = string,
> extends FlowStateBase<Id> {
  readonly status: "active";
  /** The callback phase of the running transition, if any. */
  readonly pending: "validating" | "saving" | null;
  readonly current: Id;
  /** One-based position of the current step among eligible steps. */
  readonly position: number;
  /** Number of eligible steps at the last evaluation. */
  readonly count: number;
  /** A step is current, and nothing is pending or disposed. */
  readonly canNext: boolean;
  readonly canBack: boolean;
}

/** Every eligible step is complete; there is at least one. */
export interface FlowCompleteState<
  Id extends string = string,
> extends FlowStateBase<Id> {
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
export interface FlowEmptyState<
  Id extends string = string,
> extends FlowStateBase<Id> {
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
export type FlowState<Id extends string = string> =
  FlowActiveState<Id> | FlowCompleteState<Id> | FlowEmptyState<Id>;

/** `active` while a step is current, `complete` when done, `empty` when no step applies. */
export type FlowStatus = FlowState["status"];

/** The callback phase of the running transition, if any. */
export type FlowPending = FlowActiveState["pending"];

/** Serializable progress; the host owns storage. */
export interface FlowSnapshot<Id extends string = string> {
  readonly schema: 1;
  readonly flow: string;
  readonly revision: string;
  readonly current: Id | null;
  readonly completed: readonly Id[];
}

/** Outcomes shared by every action. */
export type FlowBusyOutcome =
  { readonly status: "in-progress" } | { readonly status: "disposed" };

/** The outcome of `next()`. */
export type FlowNextOutcome<Id extends string = string> =
  | FlowBusyOutcome
  | { readonly status: "advanced" }
  | { readonly status: "completed" }
  | { readonly status: "blocked"; readonly issues?: unknown }
  | { readonly status: "validation-error"; readonly error: unknown }
  | { readonly status: "save-error"; readonly error: unknown }
  | {
      readonly status: "eligibility-error";
      readonly stepId: Id;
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
export type FlowRestoreOutcome<Id extends string = string> =
  | FlowBusyOutcome
  | { readonly status: "restored" }
  | { readonly status: "incompatible"; readonly reason: FlowIncompatibility }
  | {
      readonly status: "eligibility-error";
      readonly stepId: Id;
      readonly error: unknown;
    };

/** A running journey. Methods are safe to destructure. */
export interface Flow<Id extends string = string> {
  readonly getState: () => FlowState<Id>;
  /** Notifies synchronously after each change; returns an unsubscribe function. */
  readonly subscribe: (listener: () => void) => () => void;
  readonly next: () => Promise<FlowNextOutcome<Id>>;
  /**
   * Stops waiting for a running `validate` or `save` and stays on the step.
   * The callback's signal aborts; work it ignores the signal for may still end.
   */
  readonly cancel: () => FlowCancelOutcome;
  readonly back: () => FlowMoveOutcome;
  readonly goTo: (stepId: Id) => FlowMoveOutcome;
  readonly canGoTo: (stepId: Id) => boolean;
  readonly snapshot: () => FlowSnapshot<Id>;
  /** Takes anything read back from storage; the engine checks it. */
  readonly restore: (snapshot: unknown) => FlowRestoreOutcome<Id>;
  readonly dispose: () => void;
}
