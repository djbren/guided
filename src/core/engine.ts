/** Flow's framework-neutral journey engine. Behaviour follows docs/design.md. */
import type { Flow, FlowOptions, FlowState, FlowStep } from "./types.js";

interface Model {
  readonly current: string | null;
  readonly completed: ReadonlySet<string>;
  readonly eligible: readonly string[];
  readonly complete: boolean;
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
  const eligible = initial.ids;
  const model: Model = {
    current: eligible[0] ?? null,
    completed: new Set(),
    eligible,
    complete: false,
  };

  function view(): FlowState {
    const { current, eligible: ids } = model;
    const index = current === null ? -1 : ids.indexOf(current);
    return Object.freeze({
      status: model.complete
        ? "complete"
        : current === null
          ? "empty"
          : "active",
      pending: null,
      current,
      completed: Object.freeze(
        steps.map((s) => s.id).filter((id) => model.completed.has(id)),
      ),
      position: index + 1,
      count: ids.length,
      canNext: current !== null,
      canBack: index > 0,
      disposed: false,
    });
  }

  const state = view();
  return {
    getState: () => state,
  } as unknown as Flow;
}
