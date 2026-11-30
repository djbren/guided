import { describe, expect, it } from "vitest";
import { createFlow } from "../src/index.js";
import type { FlowOptions } from "../src/index.js";
import { deferred, settle } from "./helpers.js";

const identity = { id: "intake", revision: "1" } as const;

function progress(current: string | null, completed: string[]) {
  return { schema: 1, flow: "intake", revision: "1", current, completed };
}

function journey(overrides: Partial<FlowOptions> = {}) {
  return createFlow({
    ...identity,
    steps: [{ id: "a" }, { id: "b" }, { id: "c" }],
    ...overrides,
  });
}

describe("snapshot()", () => {
  it("returns progress bound to the journey's identity", async () => {
    const flow = journey();
    await flow.next();
    expect(flow.snapshot()).toEqual({
      schema: 1,
      flow: "intake",
      revision: "1",
      current: "b",
      completed: ["a"],
    });
  });

  it("returns a fresh, serializable copy each time", () => {
    const flow = journey();
    const first = flow.snapshot();
    (first.completed as string[]).push("c");
    expect(flow.snapshot().completed).toEqual([]);
    expect(JSON.parse(JSON.stringify(first))).toEqual(first);
  });
});

describe("restore()", () => {
  it("restores progress into a new journey", async () => {
    const source = journey();
    await source.next();
    const flow = journey();
    expect(flow.restore(JSON.parse(JSON.stringify(source.snapshot())))).toEqual(
      {
        status: "restored",
      },
    );
    expect(flow.getState()).toMatchObject({
      status: "active",
      current: "b",
      completed: ["a"],
    });
  });

  it("restores a completed journey", async () => {
    const source = journey();
    for (let i = 0; i < 3; i += 1) await source.next();
    const flow = journey();
    flow.restore(source.snapshot());
    expect(flow.getState()).toMatchObject({
      status: "complete",
      completed: ["a", "b", "c"],
    });
  });

  it.each([
    ["malformed", null],
    [
      "malformed",
      { schema: 1, flow: "intake", revision: "1", current: 3, completed: [] },
    ],
    [
      "malformed",
      {
        schema: 1,
        flow: "intake",
        revision: "1",
        current: null,
        completed: "a",
      },
    ],
    [
      "schema",
      {
        schema: 2,
        flow: "intake",
        revision: "1",
        current: null,
        completed: [],
      },
    ],
    [
      "flow",
      { schema: 1, flow: "other", revision: "1", current: null, completed: [] },
    ],
    [
      "revision",
      {
        schema: 1,
        flow: "intake",
        revision: "2",
        current: null,
        completed: [],
      },
    ],
    [
      "unknown-step",
      { schema: 1, flow: "intake", revision: "1", current: "z", completed: [] },
    ],
    [
      "unknown-step",
      {
        schema: 1,
        flow: "intake",
        revision: "1",
        current: "b",
        completed: ["z"],
      },
    ],
  ])(
    "is incompatible (%s) without changing state",
    async (reason, snapshot) => {
      const flow = journey();
      await flow.next();
      const before = flow.getState();
      expect(flow.restore(snapshot)).toEqual({
        status: "incompatible",
        reason,
      });
      expect(flow.getState()).toBe(before);
    },
  );

  it("skips a restored current step that is no longer eligible", () => {
    const flow = journey({
      steps: [{ id: "a" }, { id: "b", eligible: () => false }, { id: "c" }],
    });
    flow.restore(progress("b", ["a"]));
    expect(flow.getState()).toMatchObject({ current: "c", completed: ["a"] });
  });

  it("never lets restored progress bypass an incomplete earlier step", () => {
    const flow = journey();
    flow.restore(progress("c", ["b"]));
    expect(flow.getState()).toMatchObject({ current: "a", completed: [] });
  });

  it("becomes empty when nothing applies", () => {
    const flow = journey({ steps: [{ id: "a", eligible: () => false }] });
    expect(flow.restore(progress(null, []))).toEqual({ status: "restored" });
    expect(flow.getState().status).toBe("empty");
  });

  it("returns an eligibility-error and keeps state when a predicate fails", () => {
    const failure = new Error("lookup failed");
    let broken = false;
    const flow = journey({
      steps: [
        { id: "a" },
        {
          id: "b",
          eligible: () => {
            if (broken) throw failure;
            return true;
          },
        },
      ],
    });
    const before = flow.getState();
    broken = true;
    expect(flow.restore(progress("b", ["a"]))).toEqual({
      status: "eligibility-error",
      stepId: "b",
      error: failure,
    });
    expect(flow.getState()).toBe(before);
  });

  it("reports in-progress while a callback is pending", async () => {
    const saving = deferred<undefined>();
    const flow = journey({ save: () => saving.promise });
    const pending = flow.next();
    await settle();
    expect(flow.restore(progress(null, []))).toEqual({ status: "in-progress" });
    saving.resolve(undefined);
    await pending;
  });
});
