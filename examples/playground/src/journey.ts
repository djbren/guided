/** A fictional sign-up guided by Flow, shared by two of the examples. */
import { reactive, ref, watch } from "vue";
import { useFlow } from "@guided-ui/flow-vue";
import type { FlowIncompatibility } from "@guided-ui/flow-vue";
import { record } from "./events";
import { settings } from "./settings";

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const blank = () => ({ name: "", role: "", days: [] as string[] });
type Answers = ReturnType<typeof blank>;

const draftKey = "guided-playground:sign-up";
const reasons: Record<FlowIncompatibility, string> = {
  malformed: "The saved draft cannot be read.",
  schema: "The saved draft was made by a different version of Flow.",
  flow: "The saved draft belongs to a different journey.",
  revision: "The questions have changed since this draft was saved.",
  "unknown-step": "The saved draft refers to steps that no longer exist.",
};

function isAnswers(value: unknown): value is Answers {
  const saved = value as Partial<Answers> | null | undefined;
  return (
    typeof saved?.name === "string" &&
    typeof saved.role === "string" &&
    Array.isArray(saved.days) &&
    saved.days.every((day) => typeof day === "string")
  );
}

export function useJourney() {
  const answers = reactive(blank());
  /** What stopped the last attempt to move on. */
  const problem = ref("");
  /** Counts refused attempts, so the screen can focus what needs an answer. */
  const refusals = ref(0);
  /** Why a saved draft cannot be used. It is kept until the user starts over. */
  const draftProblem = ref("");

  function check(stepId: string): string {
    if (stepId === "name" && !answers.name.trim()) return "Enter a name.";
    if (stepId === "role" && !answers.role) return "Choose one.";
    if (stepId === "days" && answers.days.length === 0)
      return "Choose at least one day.";
    return "";
  }

  // The callbacks read the settings when they run, so changes apply at once.
  const flow = useFlow({
    id: "sign-up",
    revision: settings.revision,
    steps: [
      { id: "name", label: "Your name" },
      { id: "role", label: "How you will join" },
      {
        id: "days",
        label: "Volunteering days",
        eligible: () =>
          settings.daysStep === "always" ||
          (settings.daysStep === "volunteering" &&
            answers.role === "Volunteering"),
      },
      { id: "review", label: "Review" },
    ],
    validate: (stepId) => {
      const issue = settings.validate ? check(stepId) : "";
      return issue ? { valid: false, issues: issue } : { valid: true };
    },
    save: async () => {
      if (settings.saveDelay) await wait(settings.saveDelay);
      if (settings.saveFails)
        throw new Error("The playground refused to save.");
    },
  });

  async function next(): Promise<void> {
    problem.value = "";
    const outcome = await flow.next();
    record(`next() → ${outcome.status}`);
    if (outcome.status === "blocked") {
      problem.value = String(outcome.issues);
      refusals.value += 1;
    }
    if (outcome.status === "save-error")
      problem.value = "That could not be saved. Try again.";
  }
  function back(): void {
    problem.value = "";
    record(`back() → ${flow.back().status}`);
  }
  function goTo(stepId: string): void {
    problem.value = "";
    record(`goTo("${stepId}") → ${flow.goTo(stepId).status}`);
  }
  function startOver(): void {
    const outcome = flow.restore({
      schema: 1,
      flow: "sign-up",
      revision: settings.revision,
      current: null,
      completed: [],
    });
    record(`restore() → ${outcome.status}`);
    if (outcome.status !== "restored") return;
    problem.value = "";
    draftProblem.value = "";
    Object.assign(answers, blank());
    keepDraft();
  }

  function loadDraft(): void {
    let saved: { answers?: unknown; flow?: unknown } | null;
    try {
      const text = localStorage.getItem(draftKey);
      if (text === null) return;
      saved = JSON.parse(text) as typeof saved;
    } catch {
      draftProblem.value = reasons.malformed;
      return;
    }
    if (!isAnswers(saved?.answers)) {
      draftProblem.value = reasons.malformed;
      return;
    }
    // Answers first: they decide which steps apply.
    Object.assign(answers, saved.answers);
    const outcome = flow.restore(saved.flow);
    record(`restore() → ${outcome.status}`);
    if (outcome.status === "restored") return;
    Object.assign(answers, blank());
    draftProblem.value =
      outcome.status === "incompatible"
        ? reasons[outcome.reason]
        : reasons.malformed;
  }
  function keepDraft(): void {
    if (draftProblem.value) return;
    try {
      if (settings.draft)
        localStorage.setItem(
          draftKey,
          JSON.stringify({ answers, flow: flow.snapshot() }),
        );
      else localStorage.removeItem(draftKey);
    } catch {
      record("The browser refused to keep the draft");
    }
  }

  if (settings.draft) loadDraft();
  watch([flow.state, () => JSON.stringify(answers)], keepDraft);
  watch(
    () => settings.draft,
    () => {
      draftProblem.value = "";
      keepDraft();
    },
  );

  return {
    answers,
    problem,
    refusals,
    draftProblem,
    state: flow.state,
    steps: flow.steps,
    canGoTo: flow.canGoTo,
    next,
    back,
    goTo,
    startOver,
  };
}

export type Journey = ReturnType<typeof useJourney>;
