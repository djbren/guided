/** Flow's framework-neutral journey engine. Behaviour follows docs/design.md. */
import type {
  Flow,
  FlowMoveOutcome,
  FlowNextOutcome,
  FlowOptions,
  FlowPending,
  FlowState,
  FlowStep,
  FlowValidation,
} from "./types.js";

interface Model {
  readonly current: string | null;
  readonly completed: ReadonlySet<string>;
  readonly eligible: readonly string[];
  readonly complete: boolean;
  readonly pending: FlowPending;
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

function requireText(value: unknown, name: string): string {
  if (typeof value !== "string" || value === "")
    throw new TypeError(`${name} must be a non-empty string.`);
  return value;
}

/** Creates a journey over fixed, ordered steps. */
export function createFlow(options: FlowOptions): Flow {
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
  let model: Model = {
    current: initial.ids[0] ?? null,
    completed: new Set(),
    eligible: initial.ids,
    complete: false,
    pending: null,
  };
  const listeners = new Set<() => void>();
  let notifying = false;

  function view(): FlowState {
    const { current, eligible: ids, pending } = model;
    const index = current === null ? -1 : ids.indexOf(current);
    const idle = pending === null;
    return Object.freeze({
      status: model.complete
        ? "complete"
        : current === null
          ? "empty"
          : "active",
      pending,
      current,
      completed: Object.freeze(
        steps.map((s) => s.id).filter((id) => model.completed.has(id)),
      ),
      position: index + 1,
      count: ids.length,
      canNext: idle && current !== null,
      canBack: idle && (model.complete ? ids.length > 0 : index > 0),
      disposed: false,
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
    return notifying || model.pending !== null;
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
    const complete = target === undefined;
    commit({
      current: target ?? null,
      completed,
      eligible: ids,
      complete,
      pending: null,
    });
    return { status: complete ? "completed" : "advanced" };
  }

  /** Ends a transition without moving. */
  function release(outcome: FlowNextOutcome): FlowNextOutcome {
    commit({ ...model, pending: null });
    return outcome;
  }

  async function next(): Promise<FlowNextOutcome> {
    if (busy()) return { status: "in-progress" };
    if (model.complete) return { status: "unavailable" };
    const before = evaluate();
    if ("error" in before) return { status: "eligibility-error", ...before };
    if (before.ids.length === 0) {
      commit({ ...model, current: null, eligible: before.ids });
      return { status: "no-applicable-steps" };
    }
    const current = model.current;
    if (current === null) {
      commit({
        ...model,
        current: before.ids[0] ?? null,
        eligible: before.ids,
      });
      return { status: "advanced" };
    }
    if (!before.ids.includes(current))
      return advance(current, before.ids, model.completed);

    if (validate) {
      commit({ ...model, pending: "validating" });
      let verdict: unknown;
      try {
        verdict = await validate(current);
      } catch (error) {
        return release({ status: "validation-error", error });
      }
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
      commit({ ...model, pending: "saving" });
      try {
        await save(current);
      } catch (error) {
        return release({ status: "save-error", error });
      }
    }
    const after = evaluate();
    if ("error" in after)
      return release({ status: "eligibility-error", ...after });
    return advance(current, after.ids, new Set(model.completed).add(current));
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
    if (model.complete) return true;
    return model.current !== null && at < rank(model.current);
  }

  /** Reopens `id`: it becomes current and it and every later step lose completion. */
  function reopen(id: string): FlowMoveOutcome {
    const at = rank(id);
    const completed = new Set(
      [...model.completed].filter((done) => rank(done) < at),
    );
    commit({ ...model, current: id, completed, complete: false });
    return { status: "moved" };
  }

  function back(): FlowMoveOutcome {
    if (busy()) return { status: "in-progress" };
    const target = model.complete
      ? model.eligible.at(-1)
      : model.current === null
        ? undefined
        : model.eligible.filter((id) => behind(id)).at(-1);
    return target === undefined ? { status: "unavailable" } : reopen(target);
  }

  function goTo(id: string): FlowMoveOutcome {
    const reachable = behind(id);
    if (busy()) return { status: "in-progress" };
    return reachable ? reopen(id) : { status: "unavailable" };
  }

  function canGoTo(id: string): boolean {
    const reachable = behind(id);
    return reachable && !busy();
  }

  function subscribe(listener: () => void): () => void {
    if (typeof listener !== "function")
      throw new TypeError("subscribe requires a function.");
    const entry = () => {
      listener();
    };
    listeners.add(entry);
    return () => {
      listeners.delete(entry);
    };
  }

  return {
    getState: () => state,
    subscribe,
    next,
    back,
    goTo,
    canGoTo,
  } as unknown as Flow;
}
