import { describe, expect, it } from "vitest";
import { createFlow } from "../src/index.js";

const identity = { id: "intake", revision: "1" } as const;

describe("createFlow", () => {
  it("starts active on the first eligible step", () => {
    const flow = createFlow({
      ...identity,
      steps: [{ id: "a" }, { id: "b", eligible: () => false }, { id: "c" }],
    });
    expect(flow.getState()).toEqual({
      status: "active",
      pending: null,
      current: "a",
      completed: [],
      position: 1,
      count: 2,
      canNext: true,
      canBack: false,
      disposed: false,
    });
  });

  it("starts empty when no step applies", () => {
    const flow = createFlow({
      ...identity,
      steps: [{ id: "a", eligible: () => false }],
    });
    expect(flow.getState()).toMatchObject({
      status: "empty",
      current: null,
      position: 0,
      count: 0,
      canNext: false,
      canBack: false,
    });
  });
});

describe("createFlow rejects programming mistakes", () => {
  it.each([
    ["a missing id", { revision: "1", steps: [] }],
    ["an empty revision", { id: "intake", revision: "", steps: [] }],
    ["non-array steps", { ...identity, steps: "a" }],
    ["an empty step ID", { ...identity, steps: [{ id: "" }] }],
    ["duplicate step IDs", { ...identity, steps: [{ id: "a" }, { id: "a" }] }],
    [
      "a non-function predicate",
      { ...identity, steps: [{ id: "a", eligible: true }] },
    ],
  ])("throws a TypeError for %s", (_name, options) => {
    expect(() => createFlow(options as never)).toThrow(TypeError);
  });

  it("rethrows a predicate's error, since there is no outcome to return yet", () => {
    const failure = new Error("host state unavailable");
    expect(() =>
      createFlow({
        ...identity,
        steps: [
          {
            id: "a",
            eligible: () => {
              throw failure;
            },
          },
        ],
      }),
    ).toThrow(failure);
  });

  it("throws a TypeError when a predicate returns a non-boolean", () => {
    expect(() =>
      createFlow({
        ...identity,
        steps: [{ id: "a", eligible: (() => "yes") as never }],
      }),
    ).toThrow(TypeError);
  });

  it("copies the step list so later host changes have no effect", () => {
    const steps = [{ id: "a" }, { id: "b" }];
    const flow = createFlow({ ...identity, steps });
    steps.push({ id: "c" });
    expect(flow.getState().count).toBe(2);
  });
});
