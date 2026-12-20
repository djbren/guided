import { describe, expect, it } from "vitest";
import { createFlow } from "../src/index.js";
import type { FlowOptions, FlowValidation } from "../src/index.js";
import { deferred, settle } from "./helpers.js";

function journey(overrides: Partial<FlowOptions> = {}) {
  return createFlow({
    id: "intake",
    revision: "1",
    steps: [{ id: "a" }, { id: "b" }],
    ...overrides,
  });
}
const never = () => new Promise<never>(() => undefined);

describe("cancel()", () => {
  it("frees a journey whose save never finishes", async () => {
    const flow = journey({ save: never });
    const pending = flow.next();
    await settle();
    expect(flow.getState().pending).toBe("saving");
    expect(flow.cancel()).toEqual({ status: "cancelled" });
    expect(flow.getState()).toMatchObject({
      current: "a",
      completed: [],
      pending: null,
      canNext: true,
    });
    expect(await pending).toEqual({ status: "cancelled" });
  });

  it("cancels validation, and nothing is saved", async () => {
    const validation = deferred<FlowValidation>();
    let saved = false;
    const flow = journey({
      validate: () => validation.promise,
      save: () => {
        saved = true;
      },
    });
    const pending = flow.next();
    expect(flow.cancel()).toEqual({ status: "cancelled" });
    validation.resolve({ valid: true });
    expect(await pending).toEqual({ status: "cancelled" });
    await settle();
    expect(saved).toBe(false);
    expect(flow.getState().current).toBe("a");
  });

  it("gives both callbacks one signal, aborted only by cancelling", async () => {
    const signals: AbortSignal[] = [];
    const saving = deferred<undefined>();
    const flow = journey({
      validate: (_id, { signal }) => {
        signals.push(signal);
        return { valid: true };
      },
      save: (_id, { signal }) => {
        signals.push(signal);
        return saving.promise;
      },
    });
    const pending = flow.next();
    await settle();
    expect(signals).toHaveLength(2);
    expect(signals[1]).toBe(signals[0]);
    expect(signals[0]?.aborted).toBe(false);
    saving.resolve(undefined);
    expect(await pending).toEqual({ status: "advanced" });
    flow.dispose();
    expect(signals[0]?.aborted).toBe(false);
  });

  it("aborts the signal, and reports cancelled when the callback rejects for it", async () => {
    const flow = journey({
      save: (_id, { signal }) =>
        new Promise((_resolve, reject) => {
          signal.addEventListener("abort", () => {
            reject(new Error("aborted"));
          });
        }),
    });
    const pending = flow.next();
    await settle();
    flow.cancel();
    expect(await pending).toEqual({ status: "cancelled" });
  });

  it("wins over a callback that settled in the same moment", async () => {
    const saving = deferred<undefined>();
    const flow = journey({ save: () => saving.promise });
    const pending = flow.next();
    await settle();
    saving.resolve(undefined);
    flow.cancel();
    expect(await pending).toEqual({ status: "cancelled" });
    expect(flow.getState().current).toBe("a");
  });

  it("keeps a late result away from the next attempt", async () => {
    const saves = [deferred<undefined>(), deferred<undefined>()];
    let attempt = 0;
    const flow = journey({
      save: () => saves[attempt++]?.promise ?? Promise.resolve(),
    });
    const first = flow.next();
    await settle();
    flow.cancel();
    const second = flow.next();
    await settle();
    saves[0]?.resolve(undefined);
    expect(await first).toEqual({ status: "cancelled" });
    await settle();
    expect(flow.getState()).toMatchObject({ current: "a", pending: "saving" });
    saves[1]?.resolve(undefined);
    expect(await second).toEqual({ status: "advanced" });
    expect(flow.getState().current).toBe("b");
  });

  it("lets an abort listener start again", async () => {
    let attempt = 0;
    let again: Promise<unknown> | undefined;
    const flow = journey({
      save: (_id, { signal }) => {
        attempt += 1;
        if (attempt > 1) return undefined;
        signal.addEventListener("abort", () => {
          again = flow.next();
        });
        return never();
      },
    });
    const pending = flow.next();
    await settle();
    flow.cancel();
    expect(await pending).toEqual({ status: "cancelled" });
    expect(await again).toEqual({ status: "advanced" });
  });

  it("is unavailable with nothing running, and disposed afterwards", async () => {
    const flow = journey();
    expect(flow.cancel()).toEqual({ status: "unavailable" });
    await flow.next();
    expect(flow.cancel()).toEqual({ status: "unavailable" });
    flow.dispose();
    expect(flow.cancel()).toEqual({ status: "disposed" });
  });

  it("notifies once, and is in-progress inside a listener", async () => {
    const flow = journey({ save: never });
    void flow.next();
    await settle();
    const seen: unknown[] = [];
    flow.subscribe(() => {
      seen.push([flow.getState().pending, flow.cancel().status]);
    });
    flow.cancel();
    expect(seen).toEqual([[null, "in-progress"]]);
  });
});

it("dispose() aborts a running callback and ends next() at once", async () => {
  let signal: AbortSignal | undefined;
  const flow = journey({
    save: (_id, context) => {
      signal = context.signal;
      return never();
    },
  });
  const pending = flow.next();
  await settle();
  flow.dispose();
  expect(signal?.aborted).toBe(true);
  expect(await pending).toEqual({ status: "disposed" });
});
