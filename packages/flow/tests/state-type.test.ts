/**
 * Type-level tests: `FlowState` is a union on `status`, so checking the status
 * narrows every field that is fixed in that status. The type checks run these;
 * at run time they only confirm the states exist.
 */
import { describe, expectTypeOf, it } from "vitest";
import { createFlow } from "../src/index.js";
import type {
  FlowActiveState,
  FlowCompleteState,
  FlowEmptyState,
  FlowPending,
  FlowState,
  FlowStatus,
  FlowStep,
} from "../src/index.js";

// Steps typed as plain `FlowStep[]`, so the state uses `string` IDs.
const steps: FlowStep[] = [{ id: "a" }];
const flow = createFlow({ id: "journey", revision: "1", steps });

describe("FlowState", () => {
  it("is the union of its three states", () => {
    expectTypeOf(flow.getState()).toEqualTypeOf<FlowState>();
    expectTypeOf<FlowState>().toEqualTypeOf<
      FlowActiveState | FlowCompleteState | FlowEmptyState
    >();
  });

  it("narrows an active state on its status", () => {
    const state = flow.getState();
    if (state.status !== "active") return;
    expectTypeOf(state).toEqualTypeOf<FlowActiveState>();
    expectTypeOf(state.current).toEqualTypeOf<string>();
    expectTypeOf(state.pending).toEqualTypeOf<FlowPending>();
    expectTypeOf(state.position).toEqualTypeOf<number>();
    expectTypeOf(state.count).toEqualTypeOf<number>();
    expectTypeOf(state.canNext).toEqualTypeOf<boolean>();
    expectTypeOf(state.canBack).toEqualTypeOf<boolean>();
  });

  it("fixes what cannot vary in a complete state", () => {
    expectTypeOf<FlowCompleteState["status"]>().toEqualTypeOf<"complete">();
    expectTypeOf<FlowCompleteState["current"]>().toEqualTypeOf<null>();
    expectTypeOf<FlowCompleteState["pending"]>().toEqualTypeOf<null>();
    expectTypeOf<FlowCompleteState["position"]>().toEqualTypeOf<0>();
    expectTypeOf<FlowCompleteState["canNext"]>().toEqualTypeOf<false>();
    expectTypeOf<FlowCompleteState["canBack"]>().toEqualTypeOf<boolean>();
    expectTypeOf<FlowCompleteState["count"]>().toEqualTypeOf<number>();
  });

  it("fixes what cannot vary in an empty state", () => {
    expectTypeOf<FlowEmptyState["status"]>().toEqualTypeOf<"empty">();
    expectTypeOf<FlowEmptyState["current"]>().toEqualTypeOf<null>();
    expectTypeOf<FlowEmptyState["pending"]>().toEqualTypeOf<null>();
    expectTypeOf<FlowEmptyState["position"]>().toEqualTypeOf<0>();
    expectTypeOf<FlowEmptyState["count"]>().toEqualTypeOf<0>();
    expectTypeOf<FlowEmptyState["canNext"]>().toEqualTypeOf<false>();
    expectTypeOf<FlowEmptyState["canBack"]>().toEqualTypeOf<false>();
  });

  it("keeps the fields every state shares", () => {
    expectTypeOf<FlowState["completed"]>().toEqualTypeOf<readonly string[]>();
    expectTypeOf<FlowState["disposed"]>().toEqualTypeOf<boolean>();
  });

  it("derives the status and pending types from the states", () => {
    expectTypeOf<FlowStatus>().toEqualTypeOf<FlowState["status"]>();
    expectTypeOf<FlowStatus>().toEqualTypeOf<"active" | "complete" | "empty">();
    expectTypeOf<FlowPending>().toEqualTypeOf<FlowActiveState["pending"]>();
    expectTypeOf<FlowPending>().toEqualTypeOf<"validating" | "saving" | null>();
  });
});
