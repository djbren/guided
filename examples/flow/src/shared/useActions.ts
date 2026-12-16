/** Runs a Flow action and turns its outcome into focus and feedback. */
import { nextTick, ref, shallowRef } from "vue";
import type { Ref } from "vue";
import type { FlowMoveOutcome, FlowNextOutcome } from "@brendenchu/flow-vue";
import { message } from "./useDraft";

type Outcome = FlowNextOutcome | FlowMoveOutcome;
type Action = () => Outcome | Promise<Outcome>;

export interface Focusable {
  focusHeading(): void;
  focusInvalid(): void;
}

export function useActions(
  frame: Ref<Focusable | undefined>,
  blocked: () => boolean,
) {
  const error = ref("");
  /** The action to offer again after a failed save. */
  const retry = shallowRef<Action>();

  async function run(action: Action): Promise<void> {
    if (blocked()) return;
    error.value = "";
    retry.value = undefined;
    const outcome = await action();
    switch (outcome.status) {
      case "advanced":
      case "completed":
      case "moved":
        await nextTick();
        frame.value?.focusHeading();
        break;
      case "blocked":
        await nextTick();
        frame.value?.focusInvalid();
        break;
      case "save-error":
        error.value = message(outcome.error);
        retry.value = action;
        break;
      case "validation-error":
      case "eligibility-error":
        error.value = `Something went wrong: ${message(outcome.error)}`;
        break;
      default:
        break;
    }
  }

  return { run, error, retry };
}
