/** A fictional sign-up guided by Flow, shared by two of the examples. */
import { reactive, ref, watch } from "vue";
import { useFlow } from "@guided-ui/flow-vue";
import type { FlowIncompatibility } from "@guided-ui/flow-vue";
import { record } from "./events";
import { explain, limitedNext, pretendCheck, pretendSave } from "./pretend";
import { settings } from "./settings";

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
  /** Counts failed attempts, so the screen can focus what needs an answer. */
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

  const steps = [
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
  ] as const;

  // The callbacks read the settings when they run, so changes apply at once.
  const flow = useFlow({
    id: "sign-up",
    revision: settings.revision,
    steps,
    validate: async (stepId, { signal }) => {
      const issues =
        (settings.validate && check(stepId)) || (await pretendCheck(signal));
      return issues ? { valid: false, issues } : { valid: true };
    },
    save: (_stepId, { signal }) => pretendSave(signal),
  });

  async function next(): Promise<void> {
    problem.value = "";
    const outcome = await limitedNext(flow);
    record(`next() → ${outcome.status}`);
    problem.value = explain(outcome);
    if (problem.value) refusals.value += 1;
  }
  function back(): void {
    problem.value = "";
    record(`back() → ${flow.back().status}`);
  }
  // Slides' go event gives a plain string: check it against the journey's
  // own steps before goTo, which takes only their IDs.
  const isStep = (id: string): id is (typeof steps)[number]["id"] =>
    steps.some((step) => step.id === id);
  function goTo(stepId: string): void {
    if (!isStep(stepId)) return;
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
    cancel: flow.cancel,
    startOver,
  };
}

export type Journey = ReturnType<typeof useJourney>;
