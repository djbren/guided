/** Pretend servers for checking and saving: slow, failing or never finishing. */
import type { FlowNextOutcome, UseFlowReturn } from "@guided-ui/flow-vue";
import { settings } from "./settings";

function wait(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = ms === Infinity ? undefined : setTimeout(resolve, ms);
    signal.addEventListener("abort", () => {
      clearTimeout(timer);
      reject(new Error("Stopped."));
    });
  });
}

async function answer(
  delay: number,
  result: string,
  signal: AbortSignal,
): Promise<void> {
  if (result === "hangs") await wait(Infinity, signal);
  if (delay) await wait(delay, signal);
  if (result === "fails") throw new Error("The playground failed this.");
}

/** Resolves to why the answer is refused, or nothing. */
export async function pretendCheck(signal: AbortSignal): Promise<string> {
  await answer(settings.checkDelay, settings.checkResult, signal);
  return settings.checkResult === "refuses"
    ? "The playground refused this answer."
    : "";
}

export function pretendSave(signal: AbortSignal): Promise<void> {
  return answer(settings.saveDelay, settings.saveResult, signal);
}

/** Moves on, and gives up after the time limit when there is one. */
export async function limitedNext(
  flow: Pick<UseFlowReturn, "next" | "cancel">,
): Promise<FlowNextOutcome> {
  if (!settings.timeLimit) return flow.next();
  const timer = setTimeout(flow.cancel, settings.timeLimit);
  try {
    return await flow.next();
  } finally {
    clearTimeout(timer);
  }
}

/** What to tell the user, or nothing when the move went through. */
export function explain(outcome: FlowNextOutcome): string {
  switch (outcome.status) {
    case "blocked":
      return String(outcome.issues);
    case "validation-error":
      return "That could not be checked. Try again.";
    case "save-error":
      return "That could not be saved. Try again.";
    case "cancelled":
      return "That was stopped. Try again.";
    default:
      return "";
  }
}
