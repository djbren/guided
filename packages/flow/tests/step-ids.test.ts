/**
 * Type-level tests: step IDs are inferred from the steps, so a mistyped ID
 * fails to compile, and steps built at run time fall back to `string`. The
 * type checks run these; at run time they only exercise the calls.
 */
import { describe, expectTypeOf, it } from "vitest";
import { createFlow } from "../src/index.js";
import type {
  Flow,
  FlowNextOutcome,
  FlowSnapshot,
  FlowState,
  FlowStep,
} from "../src/index.js";

type Id = "name" | "email";

const flow = createFlow({
  id: "journey",
  revision: "1",
  steps: [{ id: "name" }, { id: "email" }],
  validate: (stepId) => {
    expectTypeOf(stepId).toEqualTypeOf<Id>();
    return { valid: true };
  },
  save: (stepId) => {
    expectTypeOf(stepId).toEqualTypeOf<Id>();
  },
});

describe("step IDs", () => {
  it("are inferred from inline steps", () => {
    expectTypeOf(flow).toEqualTypeOf<Flow<Id>>();
    expectTypeOf(flow.getState()).toEqualTypeOf<FlowState<Id>>();
  });

  it("reach the state, the outcomes and the snapshot", () => {
    const state = flow.getState();
    expectTypeOf(state.completed).toEqualTypeOf<readonly Id[]>();
    if (state.status === "active")
      expectTypeOf(state.current).toEqualTypeOf<Id>();
    expectTypeOf(flow.next).returns.resolves.toEqualTypeOf<
      FlowNextOutcome<Id>
    >();
    expectTypeOf(flow.snapshot()).toEqualTypeOf<FlowSnapshot<Id>>();
    expectTypeOf(flow.snapshot().current).toEqualTypeOf<Id | null>();
  });

  it("must be known to goTo and canGoTo", () => {
    // Never called: an unknown ID also throws at run time.
    const typo = () => {
      // @ts-expect-error -- not one of the journey's steps.
      flow.goTo("emial");
    };
    expectTypeOf(typo).toBeFunction();
    expectTypeOf(flow.goTo).parameter(0).toEqualTypeOf<Id>();
    expectTypeOf(flow.canGoTo).parameter(0).toEqualTypeOf<Id>();
  });

  it("may be anything for restore, which checks it", () => {
    expectTypeOf(flow.restore).parameter(0).toEqualTypeOf<unknown>();
  });

  it("are kept from a variable declared as const", () => {
    const steps = [{ id: "name" }, { id: "email" }] as const;
    const kept = createFlow({ id: "kept", revision: "1", steps });
    expectTypeOf(kept).toEqualTypeOf<Flow<Id>>();
  });

  it("fall back to string for steps built at run time", () => {
    const steps: FlowStep[] = ["a", "b"].map((id) => ({ id }));
    const built = createFlow({ id: "built", revision: "1", steps });
    expectTypeOf(built).toEqualTypeOf<Flow>();
    expectTypeOf(built.getState().completed).toEqualTypeOf<readonly string[]>();
    expectTypeOf(built.goTo).parameter(0).toEqualTypeOf<string>();
  });
});
