/** Flow's Vue adapter. See docs/design.md, "Vue adapter". */
import {
  computed,
  getCurrentScope,
  onScopeDispose,
  shallowReadonly,
  shallowRef,
} from "vue";
import type { ComputedRef, Ref } from "vue";
import { createFlow } from "@brendenchu/flow";
import type {
  Flow,
  FlowOptions,
  FlowState,
  FlowStep,
} from "@brendenchu/flow";

/** A step with the label a progress display needs. */
export interface UseFlowStep extends FlowStep {
  /** Non-blank accessible name for the step. */
  readonly label: string;
}

export interface UseFlowOptions extends Omit<FlowOptions, "steps"> {
  readonly steps: readonly UseFlowStep[];
}

/** One entry in the progress display. */
export interface UseFlowStepView {
  readonly id: string;
  readonly label: string;
  readonly status: "done" | "current" | "upcoming";
}

export interface UseFlowReturn extends Pick<
  Flow,
  "next" | "back" | "goTo" | "canGoTo" | "snapshot" | "restore"
> {
  /** The engine's state, replaced on every change. */
  readonly state: Readonly<Ref<FlowState>>;
  /**
   * Steps for display: those currently eligible, re-evaluated reactively, plus
   * the current step. Display only: the current step changes only on a move.
   */
  readonly steps: ComputedRef<readonly UseFlowStepView[]>;
}

function labels(steps: unknown): ReadonlyMap<string, string> {
  if (!Array.isArray(steps)) throw new TypeError("steps must be an array.");
  const result = new Map<string, string>();
  for (const step of steps as unknown[]) {
    const { id, label } = (step ?? {}) as { id?: unknown; label?: unknown };
    if (typeof label !== "string" || label.trim() === "")
      throw new TypeError(
        `Step ${JSON.stringify(id)} needs a non-blank label.`,
      );
    if (typeof id === "string") result.set(id, label);
  }
  return result;
}

/**
 * Creates a journey owned by the current Vue effect scope and disposed with it.
 *
 * @throws Error outside an active effect scope; TypeError for malformed steps.
 */
export function useFlow(options: UseFlowOptions): UseFlowReturn {
  if (!getCurrentScope())
    throw new Error("useFlow must be called inside a Vue effect scope.");
  const names = labels(options.steps);
  const steps = options.steps.map(({ id, eligible }) =>
    eligible === undefined ? { id } : { id, eligible },
  );
  const flow = createFlow({ ...options, steps });
  const state = shallowRef(flow.getState());
  const unsubscribe = flow.subscribe(() => {
    state.value = flow.getState();
  });
  onScopeDispose(() => {
    unsubscribe();
    flow.dispose();
    state.value = flow.getState();
  });

  const display = computed<readonly UseFlowStepView[]>(() => {
    const { current, completed } = state.value;
    return steps
      .filter(
        (step) =>
          step.id === current || (step.eligible ? step.eligible() : true),
      )
      .map((step) => ({
        id: step.id,
        label: names.get(step.id) ?? step.id,
        status:
          step.id === current
            ? "current"
            : completed.includes(step.id)
              ? "done"
              : "upcoming",
      }));
  });

  return {
    state: shallowReadonly(state),
    steps: display,
    next: flow.next,
    back: flow.back,
    goTo: flow.goTo,
    canGoTo: (id) =>
      // Reading the ref makes canGoTo reactive inside templates and computeds.
      state.value.pending === null && flow.canGoTo(id),
    snapshot: flow.snapshot,
    restore: flow.restore,
  };
}
