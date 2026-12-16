/** A pretend server save, with a delay and an optional failure for the demo controls. */
import { ref } from "vue";

export function useDemoSave() {
  const latency = ref(300);
  const failNext = ref(false);

  async function save(): Promise<void> {
    const delay = Number.isFinite(latency.value) ? latency.value : 0;
    await new Promise((resolve) =>
      setTimeout(resolve, Math.min(Math.max(delay, 0), 2000)),
    );
    if (failNext.value) {
      failNext.value = false;
      throw new Error("Demo save failed. Your answers are still here.");
    }
  }

  return { latency, failNext, save };
}
