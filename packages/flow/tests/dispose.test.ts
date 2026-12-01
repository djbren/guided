import { describe, expect, it } from "vitest";
import { createFlow } from "../src/index.js";
import type { FlowOptions, FlowValidation } from "../src/index.js";
import { deferred, settle } from "./helpers.js";

const identity = { id: "intake", revision: "1" } as const;

function journey(overrides: Partial<FlowOptions> = {}) {
  return createFlow({
    ...identity,
    steps: [{ id: "a" }, { id: "b" }],
    ...overrides,
  });
}

describe("dispose()", () => {
  it("makes every action report disposed while reads stay safe", async () => {
    const flow = journey();
    await flow.next();
    flow.dispose();
    expect(flow.getState()).toMatchObject({
      disposed: true,
      current: "b",
      canNext: false,
      canBack: false,
    });
    expect(await flow.next()).toEqual({ status: "disposed" });
    expect(flow.back()).toEqual({ status: "disposed" });
    expect(flow.goTo("a")).toEqual({ status: "disposed" });
    expect(flow.canGoTo("a")).toBe(false);
    expect(flow.restore(flow.snapshot())).toEqual({ status: "disposed" });
    expect(flow.snapshot()).toMatchObject({ current: "b", completed: ["a"] });
  });

  it("is idempotent and sends no notification", () => {
    const flow = journey();
    let calls = 0;
    flow.subscribe(() => {
      calls += 1;
    });
    flow.dispose();
    const disposed = flow.getState();
    flow.dispose();
    expect(flow.getState()).toBe(disposed);
    expect(calls).toBe(0);
  });

  it("ignores later subscriptions", async () => {
    const flow = journey();
    flow.dispose();
    let calls = 0;
    const unsubscribe = flow.subscribe(() => {
      calls += 1;
    });
    unsubscribe();
    await flow.next();
    expect(calls).toBe(0);
  });

  it("lets a pending callback settle without saving or committing", async () => {
    const validation = deferred<FlowValidation>();
    let saved = false;
    const flow = journey({
      validate: () => validation.promise,
      save: () => {
        saved = true;
      },
    });
    const pending = flow.next();
    await settle();
    flow.dispose();
    validation.resolve({ valid: true });
    expect(await pending).toEqual({ status: "disposed" });
    expect(saved).toBe(false);
    expect(flow.getState()).toMatchObject({ current: "a", completed: [] });
  });

  it("does not commit after a save that was already running", async () => {
    const saving = deferred<undefined>();
    const flow = journey({ save: () => saving.promise });
    const pending = flow.next();
    await settle();
    flow.dispose();
    saving.resolve(undefined);
    expect(await pending).toEqual({ status: "disposed" });
    expect(flow.getState()).toMatchObject({ current: "a", completed: [] });
  });
});
