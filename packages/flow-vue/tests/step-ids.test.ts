/**
 * Type-level tests: `useFlow` infers step IDs from its steps like the engine.
 * The type checks run these; at run time they only exercise the calls.
 */
import { describe, expectTypeOf, it } from "vitest";
import { effectScope } from "vue";
import type { Ref } from "vue";
import { useFlow } from "../src/index.js";
import type { FlowState, UseFlowStepView } from "../src/index.js";

type Id = "name" | "email";

describe("useFlow step IDs", () => {
  it("are inferred from inline steps and reach what it returns", () => {
    const scope = effectScope();
    scope.run(() => {
      const flow = useFlow({
        id: "journey",
        revision: "1",
        steps: [
          { id: "name", label: "Name" },
          { id: "email", label: "Email" },
        ],
      });
      expectTypeOf(flow.state).toEqualTypeOf<Readonly<Ref<FlowState<Id>>>>();
      expectTypeOf(flow.steps.value).toEqualTypeOf<
        readonly UseFlowStepView<Id>[]
      >();
      // Never called: an unknown ID also throws at run time.
      const typo = () => {
        // @ts-expect-error -- not one of the journey's steps.
        flow.goTo("emial");
      };
      expectTypeOf(typo).toBeFunction();
      expectTypeOf(flow.goTo).parameter(0).toEqualTypeOf<Id>();
      expectTypeOf(flow.canGoTo).parameter(0).toEqualTypeOf<Id>();
    });
    scope.stop();
  });
});
