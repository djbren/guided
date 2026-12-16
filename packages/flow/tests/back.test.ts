import { describe, expect, it } from "vitest";
import { createFlow } from "../src/index.js";
import type { FlowOptions } from "../src/index.js";
import { deferred, settle } from "./helpers.js";

const identity = { id: "intake", revision: "1" } as const;

function journey(overrides: Partial<FlowOptions> = {}) {
  return createFlow({
    ...identity,
    steps: [{ id: "a" }, { id: "b" }, { id: "c" }],
    ...overrides,
  });
}

async function reach(flow: ReturnType<typeof journey>, times: number) {
  for (let i = 0; i < times; i += 1) await flow.next();
}

describe("back()", () => {
  it("moves to the previous step without callbacks and reopens it", async () => {
    const calls: string[] = [];
    const flow = journey({
      validate: (id) => {
        calls.push(`validate ${id}`);
        return { valid: true };
      },
      save: (id) => {
        calls.push(`save ${id}`);
      },
    });
    await reach(flow, 2);
    calls.length = 0;
    expect(flow.back()).toEqual({ status: "moved" });
    expect(calls).toEqual([]);
    expect(flow.getState()).toMatchObject({ current: "b", completed: ["a"] });
  });

  it("is unavailable on the first step", () => {
    expect(journey().back()).toEqual({ status: "unavailable" });
  });

  it("is unavailable in an empty journey", () => {
    const flow = journey({ steps: [{ id: "a", eligible: () => false }] });
    expect(flow.back()).toEqual({ status: "unavailable" });
  });

  it("clears completion for every later step, so they are validated again", async () => {
    const validated: string[] = [];
    const flow = journey({
      validate: (id) => {
        validated.push(id);
        return { valid: true };
      },
    });
    await reach(flow, 2);
    flow.back();
    flow.back();
    expect(flow.getState()).toMatchObject({ current: "a", completed: [] });
    validated.length = 0;
    await reach(flow, 2);
    expect(validated).toEqual(["a", "b"]);
  });

  it("reopens the last step from completion", async () => {
    const flow = journey();
    await reach(flow, 3);
    expect(flow.back()).toEqual({ status: "moved" });
    expect(flow.getState()).toMatchObject({
      status: "active",
      current: "c",
      completed: ["a", "b"],
      position: 3,
    });
  });

  it("reports in-progress while a callback is pending", async () => {
    const saving = deferred<undefined>();
    let saves = 0;
    const flow = journey({
      save: () => {
        saves += 1;
        return saves === 1 ? undefined : saving.promise;
      },
    });
    await reach(flow, 1);
    const pending = flow.next();
    await settle();
    expect(flow.back()).toEqual({ status: "in-progress" });
    saving.resolve(undefined);
    await pending;
    expect(flow.getState().current).toBe("c");
  });
});

describe("goTo()", () => {
  it("moves back to an earlier step and clears completion from it onward", async () => {
    const flow = journey();
    await reach(flow, 2);
    expect(flow.canGoTo("a")).toBe(true);
    expect(flow.goTo("a")).toEqual({ status: "moved" });
    expect(flow.getState()).toMatchObject({ current: "a", completed: [] });
  });

  it("is unavailable for the current step or any later step", async () => {
    const flow = journey();
    await reach(flow, 1);
    for (const id of ["b", "c"]) {
      expect(flow.canGoTo(id)).toBe(false);
      expect(flow.goTo(id)).toEqual({ status: "unavailable" });
    }
  });

  it("is unavailable for an ineligible step", async () => {
    const flow = journey({
      steps: [{ id: "a", eligible: () => false }, { id: "b" }, { id: "c" }],
    });
    await reach(flow, 1);
    expect(flow.canGoTo("a")).toBe(false);
    expect(flow.goTo("a")).toEqual({ status: "unavailable" });
  });

  it("reaches any eligible step from completion", async () => {
    const flow = journey();
    await reach(flow, 3);
    expect(flow.goTo("b")).toEqual({ status: "moved" });
    expect(flow.getState()).toMatchObject({
      status: "active",
      current: "b",
      completed: ["a"],
    });
  });

  it("throws a TypeError for an unknown step ID", () => {
    const flow = journey();
    expect(() => flow.goTo("z")).toThrow(TypeError);
    expect(() => flow.canGoTo("z")).toThrow(TypeError);
  });
});
