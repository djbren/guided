import { describe, expect, it } from "vitest";
import { effectScope, nextTick, reactive } from "vue";
import { useFlow } from "../src/index.js";
import type { UseFlowOptions } from "../src/index.js";

const identity = { id: "intake", revision: "1" } as const;

function mount(options: Omit<UseFlowOptions, "id" | "revision">) {
  const scope = effectScope();
  const flow = scope.run(() => useFlow({ ...identity, ...options }));
  if (!flow) throw new Error("useFlow returned nothing");
  return { scope, flow };
}

describe("useFlow", () => {
  it("throws outside an active effect scope", () => {
    expect(() =>
      useFlow({ ...identity, steps: [{ id: "a", label: "A" }] }),
    ).toThrow(Error);
  });

  it("throws a TypeError for a missing or blank label", () => {
    const scope = effectScope();
    expect(() =>
      scope.run(() =>
        useFlow({ ...identity, steps: [{ id: "a", label: " " }] }),
      ),
    ).toThrow(TypeError);
    scope.stop();
  });

  it("exposes engine state as a read-only ref that follows moves", async () => {
    const { scope, flow } = mount({
      steps: [
        { id: "a", label: "About you" },
        { id: "b", label: "Review" },
      ],
    });
    expect(flow.state.value).toMatchObject({ current: "a", position: 1 });
    expect(await flow.next()).toEqual({ status: "advanced" });
    expect(flow.state.value).toMatchObject({ current: "b", completed: ["a"] });
    expect(flow.back()).toEqual({ status: "moved" });
    expect(flow.state.value.current).toBe("a");
    scope.stop();
  });

  it("cancels a save that never finishes", async () => {
    const { scope, flow } = mount({
      steps: [{ id: "a", label: "About you" }],
      save: () => new Promise(() => undefined),
    });
    const pending = flow.next();
    expect(flow.state.value.pending).toBe("saving");
    expect(flow.cancel()).toEqual({ status: "cancelled" });
    expect(flow.state.value).toMatchObject({ pending: null, canNext: true });
    expect(await pending).toEqual({ status: "cancelled" });
    scope.stop();
  });

  it("lists labelled steps as done, current or upcoming", async () => {
    const { scope, flow } = mount({
      steps: [
        { id: "a", label: "About you" },
        { id: "b", label: "Household" },
        { id: "c", label: "Review" },
      ],
    });
    await flow.next();
    expect(flow.steps.value).toEqual([
      { id: "a", label: "About you", status: "done" },
      { id: "b", label: "Household", status: "current" },
      { id: "c", label: "Review", status: "upcoming" },
    ]);
    scope.stop();
  });

  it("re-evaluates eligibility for display without moving the current step", async () => {
    const answers = reactive({ hasPet: false });
    const { scope, flow } = mount({
      steps: [
        { id: "household", label: "Household" },
        { id: "pet", label: "Pet", eligible: () => answers.hasPet },
        { id: "review", label: "Review" },
      ],
    });
    expect(flow.steps.value.map((step) => step.id)).toEqual([
      "household",
      "review",
    ]);
    answers.hasPet = true;
    await nextTick();
    expect(flow.steps.value.map((step) => step.id)).toEqual([
      "household",
      "pet",
      "review",
    ]);
    expect(flow.state.value.current).toBe("household");
    scope.stop();
  });

  it("keeps the current step listed after it becomes ineligible", async () => {
    const answers = reactive({ hasPet: true });
    const { scope, flow } = mount({
      steps: [
        { id: "household", label: "Household" },
        { id: "pet", label: "Pet", eligible: () => answers.hasPet },
        { id: "review", label: "Review" },
      ],
    });
    await flow.next();
    answers.hasPet = false;
    expect(flow.steps.value.find((step) => step.id === "pet")?.status).toBe(
      "current",
    );
    expect(await flow.next()).toEqual({ status: "advanced" });
    expect(flow.state.value.current).toBe("review");
    scope.stop();
  });

  it("disposes the engine with its effect scope", async () => {
    const { scope, flow } = mount({ steps: [{ id: "a", label: "A" }] });
    scope.stop();
    expect(flow.state.value.disposed).toBe(true);
    expect(await flow.next()).toEqual({ status: "disposed" });
  });

  it("passes snapshot, restore, goTo and canGoTo through", async () => {
    const { scope, flow } = mount({
      steps: [
        { id: "a", label: "A" },
        { id: "b", label: "B" },
      ],
    });
    await flow.next();
    const saved = flow.snapshot();
    expect(flow.canGoTo("a")).toBe(true);
    expect(flow.goTo("a")).toEqual({ status: "moved" });
    expect(flow.restore(saved)).toEqual({ status: "restored" });
    expect(flow.state.value.current).toBe("b");
    scope.stop();
  });
});
