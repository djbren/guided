import { describe, expect, it } from "vitest";
import { createFlow } from "../src/index.js";
import type { FlowOptions, FlowState, FlowValidation } from "../src/index.js";
import { deferred, settle } from "./helpers.js";

const identity = { id: "intake", revision: "1" } as const;

function journey(overrides: Partial<FlowOptions> = {}) {
  return createFlow({
    ...identity,
    steps: [{ id: "a" }, { id: "b" }],
    ...overrides,
  });
}

describe("state publishing", () => {
  it("publishes frozen state objects", () => {
    const state = journey().getState();
    expect(Object.isFrozen(state)).toBe(true);
    expect(Object.isFrozen(state.completed)).toBe(true);
  });

  it("keeps the same state object while nothing visible changes", async () => {
    const flow = journey({ steps: [{ id: "a" }] });
    await flow.next();
    const complete = flow.getState();
    expect(await flow.next()).toEqual({ status: "unavailable" });
    expect(flow.getState()).toBe(complete);
  });

  it("leaves earlier state objects unchanged after later changes", async () => {
    const flow = journey();
    const first = flow.getState();
    await flow.next();
    expect(first.current).toBe("a");
    expect(flow.getState().current).toBe("b");
  });

  it("notifies synchronously after each change, but not on subscribing", async () => {
    const flow = journey();
    const seen: (string | null)[] = [];
    flow.subscribe(() => seen.push(flow.getState().current));
    expect(seen).toEqual([]);
    await flow.next();
    expect(seen).toEqual(["b"]);
  });

  it("stops notifying after unsubscribing", async () => {
    const flow = journey();
    let calls = 0;
    const unsubscribe = flow.subscribe(() => {
      calls += 1;
    });
    unsubscribe();
    unsubscribe();
    await flow.next();
    expect(calls).toBe(0);
  });

  it("throws a TypeError for a non-function listener", () => {
    expect(() => journey().subscribe("listener" as never)).toThrow(TypeError);
  });
});

describe("one transition at a time", () => {
  it("publishes the validating and saving phases", async () => {
    const validation = deferred<FlowValidation>();
    const saving = deferred<undefined>();
    const flow = journey({
      validate: () => validation.promise,
      save: () => saving.promise,
    });
    const phases: FlowState["pending"][] = [];
    flow.subscribe(() => phases.push(flow.getState().pending));
    const result = flow.next();
    expect(flow.getState()).toMatchObject({
      pending: "validating",
      canNext: false,
      canBack: false,
    });
    validation.resolve({ valid: true });
    await settle();
    expect(flow.getState().pending).toBe("saving");
    saving.resolve(undefined);
    expect(await result).toEqual({ status: "advanced" });
    expect(phases).toEqual(["validating", "saving", null]);
  });

  it("reports in-progress for calls made while a callback is pending, without running callbacks again", async () => {
    const saving = deferred<undefined>();
    let saves = 0;
    const flow = journey({
      save: () => {
        saves += 1;
        return saving.promise;
      },
    });
    const first = flow.next();
    await settle();
    expect(await flow.next()).toEqual({ status: "in-progress" });
    expect(saves).toBe(1);
    saving.resolve(undefined);
    expect(await first).toEqual({ status: "advanced" });
  });

  it("reports in-progress for actions started by a listener during notification", async () => {
    const flow = journey();
    let nested: unknown;
    flow.subscribe(() => {
      nested ??= flow.next();
    });
    await flow.next();
    expect(await nested).toEqual({ status: "in-progress" });
    expect(flow.getState().current).toBe("b");
  });

  it("delivers to every listener and keeps the committed state when one throws", async () => {
    const flow = journey();
    const failure = new Error("listener bug");
    let reached = false;
    flow.subscribe(() => {
      throw failure;
    });
    flow.subscribe(() => {
      reached = true;
    });
    await expect(flow.next()).rejects.toBe(failure);
    expect(reached).toBe(true);
    expect(flow.getState().current).toBe("b");
  });
});
