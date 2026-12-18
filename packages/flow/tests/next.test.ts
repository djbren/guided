import { describe, expect, it } from "vitest";
import { createFlow } from "../src/index.js";
import type { FlowOptions } from "../src/index.js";

const identity = { id: "intake", revision: "1" } as const;

function journey(overrides: Partial<FlowOptions> = {}) {
  return createFlow({
    ...identity,
    steps: [{ id: "a" }, { id: "b" }, { id: "c" }],
    ...overrides,
  });
}

describe("next()", () => {
  it("validates, then saves, then advances to the next step", async () => {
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
    expect(await flow.next()).toEqual({ status: "advanced" });
    expect(calls).toEqual(["validate a", "save a"]);
    expect(flow.getState()).toMatchObject({
      current: "b",
      completed: ["a"],
      position: 2,
      canBack: true,
    });
  });

  it("completes the journey on the last eligible step", async () => {
    const flow = journey();
    await flow.next();
    await flow.next();
    expect(await flow.next()).toEqual({ status: "completed" });
    expect(flow.getState()).toMatchObject({
      status: "complete",
      current: null,
      completed: ["a", "b", "c"],
      position: 0,
      count: 3,
      canNext: false,
      canBack: true,
    });
  });

  it("is unavailable once the journey is complete", async () => {
    const flow = journey({ steps: [{ id: "a" }] });
    await flow.next();
    expect(await flow.next()).toEqual({ status: "unavailable" });
  });

  it("awaits asynchronous callbacks", async () => {
    const flow = journey({
      validate: () => Promise.resolve({ valid: true }),
      save: () => Promise.resolve(),
    });
    expect(await flow.next()).toEqual({ status: "advanced" });
  });
});

describe("next() failures keep the journey on the current step", () => {
  it("is blocked with the host's issues when validation fails, and does not save", async () => {
    let saved = false;
    const flow = journey({
      validate: () => ({ valid: false, issues: ["name is required"] }),
      save: () => {
        saved = true;
      },
    });
    expect(await flow.next()).toEqual({
      status: "blocked",
      issues: ["name is required"],
    });
    expect(saved).toBe(false);
    expect(flow.getState()).toMatchObject({ current: "a", completed: [] });
  });

  it("reports a throwing validate callback as a validation-error", async () => {
    const failure = new Error("validator offline");
    const flow = journey({
      validate: () => Promise.reject(failure),
    });
    expect(await flow.next()).toEqual({
      status: "validation-error",
      error: failure,
    });
    expect(flow.getState().current).toBe("a");
  });

  it("reports a throwing save callback as a save-error", async () => {
    const failure = new Error("disk full");
    const flow = journey({
      save: () => {
        throw failure;
      },
    });
    expect(await flow.next()).toEqual({ status: "save-error", error: failure });
    expect(flow.getState()).toMatchObject({ current: "a", completed: [] });
  });

  it("rejects with a TypeError for a malformed validation result", async () => {
    const flow = journey({ validate: (() => true) as never });
    await expect(flow.next()).rejects.toThrow(TypeError);
    expect(flow.getState()).toMatchObject({ current: "a", pending: null });
  });

  it("can be retried explicitly after a failure", async () => {
    let attempts = 0;
    const flow = journey({
      save: () => {
        attempts += 1;
        if (attempts === 1) throw new Error("transient");
      },
    });
    expect((await flow.next()).status).toBe("save-error");
    expect(attempts).toBe(1);
    expect(await flow.next()).toEqual({ status: "advanced" });
    expect(attempts).toBe(2);
  });
});

describe("next() and eligibility", () => {
  it("skips a later step made ineligible by the step just saved", async () => {
    const answers = { hasPet: true };
    const flow = journey({
      steps: [
        { id: "household" },
        { id: "pet", eligible: () => answers.hasPet },
        { id: "review" },
      ],
      save: () => {
        answers.hasPet = false;
      },
    });
    expect(flow.getState().count).toBe(3);
    expect(await flow.next()).toEqual({ status: "advanced" });
    expect(flow.getState()).toMatchObject({
      current: "review",
      position: 2,
      count: 2,
    });
  });

  it("skips a current step that is no longer eligible, without validating or saving it", async () => {
    const answers = { hasPet: true };
    const calls: string[] = [];
    const flow = journey({
      steps: [
        { id: "household" },
        { id: "pet", eligible: () => answers.hasPet },
        { id: "review" },
      ],
      validate: (id) => {
        calls.push(`validate ${id}`);
        return { valid: true };
      },
      save: (id) => {
        calls.push(`save ${id}`);
      },
    });
    await flow.next();
    expect(flow.getState().current).toBe("pet");
    answers.hasPet = false;
    calls.length = 0;
    expect(await flow.next()).toEqual({ status: "advanced" });
    expect(calls).toEqual([]);
    expect(flow.getState()).toMatchObject({
      current: "review",
      completed: ["household"],
    });
  });

  it("completes when the skipped current step was the last one left", async () => {
    const answers = { needsReview: true };
    const flow = journey({
      steps: [
        { id: "a" },
        { id: "review", eligible: () => answers.needsReview },
      ],
    });
    await flow.next();
    answers.needsReview = false;
    expect(await flow.next()).toEqual({ status: "completed" });
    expect(flow.getState()).toMatchObject({ status: "complete", count: 1 });
  });

  it("returns an eligibility-error naming the step, and stays put", async () => {
    const failure = new Error("lookup failed");
    let broken = false;
    let saved = 0;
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
      save: () => {
        saved += 1;
      },
    });
    broken = true;
    expect(await flow.next()).toEqual({
      status: "eligibility-error",
      stepId: "b",
      error: failure,
    });
    expect(saved).toBe(0);
    expect(flow.getState()).toMatchObject({ current: "a", completed: [] });
  });

  it("returns an eligibility-error when a predicate fails after saving, without committing", async () => {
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
      save: () => {
        broken = true;
      },
    });
    expect(await flow.next()).toMatchObject({
      status: "eligibility-error",
      stepId: "b",
    });
    expect(flow.getState()).toMatchObject({ current: "a", completed: [] });
  });

  it("returns no-applicable-steps when nothing applies any more", async () => {
    const answers = { applies: true };
    const flow = journey({
      steps: [{ id: "a", eligible: () => answers.applies }],
    });
    answers.applies = false;
    expect(await flow.next()).toEqual({ status: "no-applicable-steps" });
    expect(flow.getState()).toMatchObject({
      status: "empty",
      current: null,
      count: 0,
    });
  });

  it("starts at the first eligible step when an empty journey gains one", async () => {
    const answers = { applies: false };
    const flow = journey({
      steps: [{ id: "a", eligible: () => answers.applies }],
    });
    expect(await flow.next()).toEqual({ status: "no-applicable-steps" });
    answers.applies = true;
    expect(await flow.next()).toEqual({ status: "advanced" });
    expect(flow.getState()).toMatchObject({ status: "active", current: "a" });
  });

  it("resumes an empty journey at the first incomplete eligible step", async () => {
    const answers = { applies: true };
    const flow = journey({
      steps: [
        { id: "a", eligible: () => answers.applies },
        { id: "b", eligible: () => answers.applies },
      ],
    });
    await flow.next();
    answers.applies = false;
    expect(await flow.next()).toEqual({ status: "no-applicable-steps" });
    answers.applies = true;
    expect(await flow.next()).toEqual({ status: "advanced" });
    expect(flow.getState()).toMatchObject({
      status: "active",
      current: "b",
      completed: ["a"],
    });
  });

  it("becomes empty when nothing applies after the save", async () => {
    const answers = { applies: true };
    const flow = journey({
      steps: [
        { id: "a", eligible: () => answers.applies },
        { id: "b", eligible: () => answers.applies },
      ],
      save: () => {
        answers.applies = false;
      },
    });
    expect(await flow.next()).toEqual({ status: "no-applicable-steps" });
    expect(flow.getState()).toMatchObject({
      status: "empty",
      current: null,
      completed: ["a"],
      count: 0,
    });
    answers.applies = true;
    expect(await flow.next()).toEqual({ status: "advanced" });
    expect(flow.getState()).toMatchObject({ current: "b", completed: ["a"] });
  });

  it("completes an empty journey whose eligible steps are all complete", async () => {
    const answers = { a: true, b: true };
    const flow = journey({
      steps: [
        { id: "a", eligible: () => answers.a },
        { id: "b", eligible: () => answers.b },
      ],
    });
    await flow.next();
    answers.a = false;
    answers.b = false;
    expect(await flow.next()).toEqual({ status: "no-applicable-steps" });
    answers.a = true;
    expect(await flow.next()).toEqual({ status: "completed" });
    expect(flow.getState()).toMatchObject({
      status: "complete",
      current: null,
      completed: ["a"],
    });
  });
});
