/**
 * A deliberately small draft store for the demos: answers and Flow's snapshot
 * are saved to localStorage after every change and restored on load. A draft
 * that cannot be used is reported, never silently reset.
 */
import { ref, watch } from "vue";
import type {
  FlowIncompatibility,
  UseFlowReturn,
} from "@brendenchu/flow-vue";

export interface DraftOptions<A extends object> {
  readonly key: string;
  /** The journey's `id` and `revision`, for starting over. */
  readonly id: string;
  readonly revision: string;
  readonly flow: UseFlowReturn;
  /** The reactive answers object the demo edits. */
  readonly answers: A;
  readonly initial: () => A;
  /** Returns valid answers, or undefined for anything else. */
  readonly decode: (value: unknown) => A | undefined;
}

const reasons: Record<FlowIncompatibility, string> = {
  malformed: "The saved draft cannot be read.",
  schema: "The saved draft was made by a different version of Flow.",
  flow: "The saved draft belongs to a different journey.",
  revision: "The questions have changed since this draft was saved.",
  "unknown-step": "The saved draft refers to steps that no longer exist.",
};

export function message(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export function useDraft<A extends object>(options: DraftOptions<A>) {
  const { key, flow, answers } = options;
  /** Why the saved draft cannot be used; saving pauses until the user starts over. */
  const problem = ref("");
  /** The last storage failure, if any. */
  const error = ref("");

  function write(): void {
    if (problem.value) return;
    try {
      localStorage.setItem(
        key,
        JSON.stringify({ answers, flow: flow.snapshot() }),
      );
      error.value = "";
    } catch (failure) {
      error.value = `The draft could not be saved: ${message(failure)}`;
    }
  }

  /** Restores the saved draft. Returns true when one was restored. */
  function load(): boolean {
    let raw: string | null;
    try {
      raw = localStorage.getItem(key);
    } catch (failure) {
      error.value = `The draft could not be read: ${message(failure)}`;
      return false;
    }
    if (raw === null) return false;
    let data: unknown;
    try {
      data = JSON.parse(raw);
    } catch {
      problem.value = reasons.malformed;
      return false;
    }
    const record = (typeof data === "object" && data !== null ? data : {}) as {
      answers?: unknown;
      flow?: unknown;
    };
    const saved = options.decode(record.answers);
    if (!saved) {
      problem.value = reasons.malformed;
      return false;
    }
    // Answers first: eligibility is recomputed from them during restore.
    Object.assign(answers, saved);
    const outcome = flow.restore(record.flow);
    if (outcome.status === "restored") return true;
    Object.assign(answers, options.initial());
    problem.value =
      outcome.status === "incompatible"
        ? reasons[outcome.reason]
        : "The saved draft could not be restored.";
    return false;
  }

  /** Deletes the saved draft and starts the journey again. */
  function startOver(): boolean {
    try {
      localStorage.removeItem(key);
    } catch (failure) {
      error.value = `The draft could not be deleted: ${message(failure)}`;
      return false;
    }
    Object.assign(answers, options.initial());
    problem.value = "";
    flow.restore({
      schema: 1,
      flow: options.id,
      revision: options.revision,
      current: null,
      completed: [],
    });
    write();
    return true;
  }

  watch([() => flow.state.value, () => JSON.stringify(answers)], () => {
    write();
  });

  return { problem, error, load, startOver };
}
