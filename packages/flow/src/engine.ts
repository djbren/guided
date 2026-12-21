/** Flow's framework-neutral journey engine. */
import type {
  Flow,
  FlowCancelOutcome,
  FlowMoveOutcome,
  FlowNextOutcome,
  FlowOptions,
  FlowPending,
  FlowRestoreOutcome,
  FlowSignal,
  FlowSnapshot,
  FlowState,
  FlowStep,
  FlowValidation,
} from "./types.js";

/** Where the journey is, and what only that place has. */
type Place =
  | {
      readonly kind: "active";
      readonly current: string;
      readonly pending: FlowPending;
    }
  | { readonly kind: "complete" }
  | { readonly kind: "empty" };

/** The journey's progress: where it is, what is done and what applied last. */
type Model = Place & {
  readonly completed: ReadonlySet<string>;
  readonly eligible: readonly string[];
};

/** At rest on `current`, or ending as `none` when there is no step to be on. */
function resting(
  current: string | null | undefined,
  completed: ReadonlySet<string>,
  eligible: readonly string[],
  none: "complete" | "empty",
): Model {
  return current === null || current === undefined
    ? { kind: none, completed, eligible }
    : { kind: "active", current, pending: null, completed, eligible };
}

function copySteps(steps: unknown): readonly FlowStep[] {
  if (!Array.isArray(steps)) throw new TypeError("steps must be an array.");
  const seen = new Set<string>();
  return steps.map((step: unknown) => {
    if (typeof step !== "object" || step === null)
      throw new TypeError("Each step must be an object.");
    const { id, eligible } = step as { id?: unknown; eligible?: unknown };
    if (typeof id !== "string" || id === "")
      throw new TypeError("Step IDs must be non-empty strings.");
    if (seen.has(id))
      throw new TypeError(`Duplicate step ID ${JSON.stringify(id)}.`);
    if (eligible !== undefined && typeof eligible !== "function")
      throw new TypeError(
        `Step ${JSON.stringify(id)} has a non-function eligible.`,
      );
    seen.add(id);
    return eligible === undefined
      ? { id }
      : { id, eligible: eligible as () => boolean };
  });
}

function isValidation(value: unknown): value is FlowValidation {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as { valid?: unknown }).valid === "boolean"
  );
}

interface ParsedSnapshot {
  readonly schema: number;
  readonly flow: string;
  readonly revision: string;
  readonly current: string | null;
  readonly completed: readonly string[];
}

/** Reads the snapshot's shape, or undefined when it is malformed. */
function parseSnapshot(input: unknown): ParsedSnapshot | undefined {
  if (typeof input !== "object" || input === null) return undefined;
  const { schema, flow, revision, current, completed } = input as Record<
    string,
    unknown
  >;
  if (
    typeof schema !== "number" ||
    typeof flow !== "string" ||
    typeof revision !== "string" ||
    (current !== null && typeof current !== "string") ||
    !Array.isArray(completed) ||
    !completed.every((id) => typeof id === "string")
  )
    return undefined;
  return { schema, flow, revision, current, completed: [...completed] };
}

function requireText(value: unknown, name: string): string {
  if (typeof value !== "string" || value === "")
    throw new TypeError(`${name} must be a non-empty string.`);
  return value;
}

/** One run of the callbacks, which can be stopped while either is pending. */
interface Run {
  readonly signal: FlowSignal;
  /** Resolves when stopped, so a callback that ignores the signal is not awaited. */
  readonly stopped: Promise<void>;
  readonly stop: () => void;
}

// Every supported platform has AbortController; the engine's own build loads
// no platform types, so it is typed here.
const platform = globalThis as unknown as {
  readonly AbortController: new () => {
    readonly signal: FlowSignal;
    readonly abort: () => void;
  };
};

function startRun(): Run {
  const controller = new platform.AbortController();
  let resolve: () => void = () => undefined;
  const stopped = new Promise<void>((done) => {
    resolve = done;
  });
  return {
    signal: controller.signal,
    stopped,
    stop: () => {
      resolve();
      controller.abort();
    },
  };
}

/** Creates a journey over fixed, ordered steps. */
/**
 * Starts a journey. Step IDs are inferred from inline steps, so a mistyped ID
 * fails to compile; steps built at run time give `string`.
 */
export function createFlow<const Id extends string = string>(
  options: FlowOptions<Id>,
): Flow<Id> {
  // The engine checks every ID at run time and only ever hands back the
  // host's own IDs, so narrowing the string-typed engine to `Id` is sound.
  return createEngine(options as unknown as FlowOptions) as unknown as Flow<Id>;
}

function createEngine(options: FlowOptions): Flow {
  requireText(options.id, "id");
  requireText(options.revision, "revision");
  const steps = copySteps(options.steps);
  const { validate, save } = options;
  const order = new Map(steps.map((step, index) => [step.id, index]));

  /** Evaluates every predicate; a throw or non-boolean names the failing step. */
  function evaluate():
    | { readonly ids: readonly string[] }
    | { readonly stepId: string; readonly error: unknown } {
    const ids: string[] = [];
    for (const step of steps) {
      let result: unknown = true;
      try {
        if (step.eligible) result = step.eligible();
      } catch (error) {
        return { stepId: step.id, error };
      }
      if (typeof result !== "boolean")
        return {
          stepId: step.id,
          error: new TypeError(
            `Eligibility for step ${JSON.stringify(step.id)} must be a boolean.`,
          ),
        };
      if (result) ids.push(step.id);
    }
    return { ids: Object.freeze(ids) };
  }

  const initial = evaluate();
  if ("error" in initial) throw initial.error;
  let model: Model = resting(initial.ids[0], new Set(), initial.ids, "empty");
  const listeners = new Set<() => void>();
  let notifying = false;
  let disposed = false;
  /** The latest run of the callbacks; it is under way while `pending` is set. */
  let run: Run | undefined;

  /** Why a run ended early, if it did. Read afresh after each await. */
  function interrupted({ signal }: Run): FlowNextOutcome | undefined {
    if (disposed) return { status: "disposed" };
    return signal.aborted ? { status: "cancelled" } : undefined;
  }

  function view(): FlowState {
    const completed = Object.freeze(
      steps.map((s) => s.id).filter((id) => model.completed.has(id)),
    );
    const ids = model.eligible;
    const shared = {
      pending: null,
      current: null,
      position: 0,
      completed,
    } as const;
    if (model.kind === "complete")
      return Object.freeze({
        status: "complete",
        ...shared,
        count: ids.length,
        canNext: false,
        canBack: !disposed && ids.length > 0,
        disposed,
      });
    if (model.kind === "empty")
      return Object.freeze({
        status: "empty",
        ...shared,
        count: 0,
        canNext: false,
        canBack: false,
        disposed,
      });
    const { current, pending } = model;
    const index = ids.indexOf(current);
    const idle = pending === null && !disposed;
    return Object.freeze({
      status: "active",
      pending,
      current,
      completed,
      position: index + 1,
      count: ids.length,
      canNext: idle,
      canBack: idle && index > 0,
      disposed,
    });
  }

  function same(a: FlowState, b: FlowState): boolean {
    return (
      a.status === b.status &&
      a.pending === b.pending &&
      a.current === b.current &&
      a.position === b.position &&
      a.count === b.count &&
      a.canNext === b.canNext &&
      a.canBack === b.canBack &&
      a.disposed === b.disposed &&
      a.completed.length === b.completed.length &&
      a.completed.every((id, i) => id === b.completed[i])
    );
  }

  let state = view();

  /** Replaces the model, publishes a new state if anything visible changed, and notifies. */
  function commit(next: Model): void {
    model = next;
    const candidate = view();
    if (same(candidate, state)) return;
    state = candidate;
    const errors: unknown[] = [];
    notifying = true;
    try {
      for (const listener of [...listeners]) {
        try {
          listener();
        } catch (error) {
          errors.push(error);
        }
      }
    } finally {
      notifying = false;
    }
    if (errors.length === 1) throw errors[0];
    if (errors.length > 1)
      throw new AggregateError(errors, "Flow listeners threw.");
  }

  function busy(): boolean {
    return notifying || (model.kind === "active" && model.pending !== null);
  }

  /** The first eligible step declared after `id`, if any. */
  function following(id: string, ids: readonly string[]): string | undefined {
    const at = order.get(id) ?? -1;
    return ids.find((candidate) => (order.get(candidate) ?? -1) > at);
  }

  /** Moves forward to the step after `from`, or completes the journey. */
  function advance(
    from: string,
    ids: readonly string[],
    completed: ReadonlySet<string>,
  ): FlowNextOutcome {
    const target = following(from, ids);
    commit(resting(target, completed, ids, "complete"));
    return { status: target === undefined ? "completed" : "advanced" };
  }

  /** Marks the callback phase of the running transition; only a current step has one. */
  function pend(pending: FlowPending): void {
    if (model.kind === "active") commit({ ...model, pending });
  }

  /** Ends a transition without moving. */
  function release(outcome: FlowNextOutcome): FlowNextOutcome {
    pend(null);
    return outcome;
  }

  async function next(): Promise<FlowNextOutcome> {
    if (disposed) return { status: "disposed" };
    if (busy()) return { status: "in-progress" };
    if (model.kind === "complete") return { status: "unavailable" };
    const before = evaluate();
    if ("error" in before) return { status: "eligibility-error", ...before };
    if (before.ids.length === 0) {
      commit({
        kind: "empty",
        completed: model.completed,
        eligible: before.ids,
      });
      return { status: "no-applicable-steps" };
    }
    if (model.kind === "empty") {
      const target = before.ids.find((id) => !model.completed.has(id));
      const completed =
        target === undefined
          ? model.completed
          : new Set(
              [...model.completed].filter((id) => rank(id) < rank(target)),
            );
      commit(resting(target, completed, before.ids, "complete"));
      return { status: target === undefined ? "completed" : "advanced" };
    }
    const current = model.current;
    if (!before.ids.includes(current))
      return advance(current, before.ids, model.completed);

    const own = startRun();
    run = own;
    const context = { signal: own.signal };
    if (validate) {
      pend("validating");
      let verdict: unknown;
      try {
        verdict = await Promise.race([validate(current, context), own.stopped]);
      } catch (error) {
        return (
          interrupted(own) ?? release({ status: "validation-error", error })
        );
      }
      const early = interrupted(own);
      if (early) return early;
      if (!isValidation(verdict)) {
        release({ status: "unavailable" });
        throw new TypeError(
          "validate must return { valid: true } or { valid: false, issues }.",
        );
      }
      if (!verdict.valid)
        return release(
          "issues" in verdict
            ? { status: "blocked", issues: verdict.issues }
            : { status: "blocked" },
        );
    }
    if (save) {
      pend("saving");
      try {
        await Promise.race([save(current, context), own.stopped]);
      } catch (error) {
        return interrupted(own) ?? release({ status: "save-error", error });
      }
      const early = interrupted(own);
      if (early) return early;
    }
    const after = evaluate();
    if ("error" in after)
      return release({ status: "eligibility-error", ...after });
    const completed = new Set(model.completed).add(current);
    if (after.ids.length === 0) {
      commit({ kind: "empty", completed, eligible: after.ids });
      return { status: "no-applicable-steps" };
    }
    return advance(current, after.ids, completed);
  }

  /** Ends the running transition on its step, without waiting for the callback. */
  function cancel(): FlowCancelOutcome {
    if (disposed) return { status: "disposed" };
    if (notifying) return { status: "in-progress" };
    if (!busy()) return { status: "unavailable" };
    const own = run;
    try {
      pend(null);
    } finally {
      own?.stop();
    }
    return { status: "cancelled" };
  }

  function rank(id: string): number {
    const at = order.get(id);
    if (at === undefined)
      throw new TypeError(`Unknown step ID ${JSON.stringify(id)}.`);
    return at;
  }

  /** Whether `id` is an eligible step before the current one (any, once complete). */
  function behind(id: string): boolean {
    const at = rank(id);
    if (!model.eligible.includes(id)) return false;
    if (model.kind === "complete") return true;
    return model.kind === "active" && at < rank(model.current);
  }

  /** Reopens `id`: it becomes current and it and every later step lose completion. */
  function reopen(id: string): FlowMoveOutcome {
    const at = rank(id);
    const completed = new Set(
      [...model.completed].filter((done) => rank(done) < at),
    );
    commit({
      kind: "active",
      current: id,
      pending: null,
      completed,
      eligible: model.eligible,
    });
    return { status: "moved" };
  }

  function back(): FlowMoveOutcome {
    if (disposed) return { status: "disposed" };
    if (busy()) return { status: "in-progress" };
    const target =
      model.kind === "complete"
        ? model.eligible.at(-1)
        : model.kind === "active"
          ? model.eligible.filter((id) => behind(id)).at(-1)
          : undefined;
    return target === undefined ? { status: "unavailable" } : reopen(target);
  }

  function goTo(id: string): FlowMoveOutcome {
    const reachable = behind(id);
    if (disposed) return { status: "disposed" };
    if (busy()) return { status: "in-progress" };
    return reachable ? reopen(id) : { status: "unavailable" };
  }

  function canGoTo(id: string): boolean {
    const reachable = behind(id);
    return reachable && !disposed && !busy();
  }

  function snapshot(): FlowSnapshot {
    return {
      schema: 1,
      flow: options.id,
      revision: options.revision,
      current: model.kind === "active" ? model.current : null,
      completed: [...state.completed],
    };
  }

  function restore(input: unknown): FlowRestoreOutcome {
    if (disposed) return { status: "disposed" };
    if (busy()) return { status: "in-progress" };
    const parsed = parseSnapshot(input);
    if (parsed === undefined)
      return { status: "incompatible", reason: "malformed" };
    if (parsed.schema !== 1)
      return { status: "incompatible", reason: "schema" };
    if (parsed.flow !== options.id)
      return { status: "incompatible", reason: "flow" };
    if (parsed.revision !== options.revision)
      return { status: "incompatible", reason: "revision" };
    const named = parsed.current === null ? [] : [parsed.current];
    if ([...named, ...parsed.completed].some((id) => !order.has(id)))
      return { status: "incompatible", reason: "unknown-step" };

    const evaluated = evaluate();
    if ("error" in evaluated)
      return { status: "eligibility-error", ...evaluated };
    const ids = evaluated.ids;
    const done = new Set(parsed.completed);
    const gap = ids.find((id) => !done.has(id));
    const wanted = parsed.current;
    const resumable =
      wanted !== null &&
      ids.includes(wanted) &&
      ids.every((id) => rank(id) >= rank(wanted) || done.has(id));
    const current = resumable ? wanted : (gap ?? null);
    const completed =
      current === null
        ? done
        : new Set([...done].filter((id) => rank(id) < rank(current)));
    commit(
      resting(current, completed, ids, ids.length > 0 ? "complete" : "empty"),
    );
    return { status: "restored" };
  }

  function subscribe(listener: () => void): () => void {
    if (typeof listener !== "function")
      throw new TypeError("subscribe requires a function.");
    if (disposed) return () => undefined;
    const entry = () => {
      listener();
    };
    listeners.add(entry);
    return () => {
      listeners.delete(entry);
    };
  }

  /** Stops notifications and makes actions inert; reads stay safe. No final notification. */
  function dispose(): void {
    if (disposed) return;
    disposed = true;
    listeners.clear();
    const running = model.kind === "active" && model.pending !== null;
    if (model.kind === "active") model = { ...model, pending: null };
    state = view();
    if (running) run?.stop();
  }

  return {
    getState: () => state,
    subscribe,
    next,
    cancel,
    back,
    goTo,
    canGoTo,
    snapshot,
    restore,
    dispose,
  };
}
