/**
 * Model-based tests: random sequences of actions and eligibility changes, with
 * the rules every state must keep checked after each one.
 */
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { createFlow } from "../src/index.js";
import type { Flow, FlowSnapshot, FlowState } from "../src/index.js";
import { deferred, settle } from "./helpers.js";

type Verdict = "valid" | "invalid" | "validate-throws" | "save-throws";

/** What the host controls: which steps apply and how callbacks answer. */
interface Host {
  readonly ids: readonly string[];
  readonly eligible: Map<string, boolean>;
  verdict: Verdict;
  /** Eligibility a successful save switches to, as saved data can change it. */
  afterSave: readonly boolean[] | null;
}

interface Real {
  readonly host: Host;
  readonly flow: Flow;
  /** The state seen at each notification since the last command. */
  seen: FlowState[];
}

/** The model only tracks disposal; the rules below read the real state. */
interface Model {
  disposed: boolean;
}

const identity = { id: "journey", revision: "1" } as const;

function start(ids: readonly string[], eligible: readonly boolean[]): Real {
  const host: Host = {
    ids,
    eligible: new Map(ids.map((id, index) => [id, eligible[index] ?? true])),
    verdict: "valid",
    afterSave: null,
  };
  const flow = createFlow({
    ...identity,
    steps: ids.map((id) => ({
      id,
      eligible: () => host.eligible.get(id) ?? true,
    })),
    validate: () => {
      if (host.verdict === "validate-throws") throw new Error("validate");
      return host.verdict === "invalid"
        ? { valid: false, issues: ["invalid"] }
        : { valid: true };
    },
    save: () => {
      if (host.verdict === "save-throws") throw new Error("save");
      host.afterSave?.forEach((on, at) => {
        const id = host.ids[at];
        if (id !== undefined) host.eligible.set(id, on);
      });
    },
  });
  const real: Real = { host, flow, seen: [] };
  flow.subscribe(() => {
    real.seen.push(flow.getState());
  });
  return real;
}

const rank = (host: Host, id: string) => host.ids.indexOf(id);
const applies = (host: Host, id: string) => host.eligible.get(id) ?? true;

/** Rules that hold for every state, whatever led to it. */
function checkState(host: Host, state: FlowState): void {
  if (state.status === "active") expect(state.current).not.toBeNull();
  else expect(state.current).toBeNull();
  // The design's state diagram: callbacks run only while active.
  if (state.pending !== null) expect(state.status).toBe("active");

  // Completed steps are unique, in declaration order and, while a step is
  // current, all before it.
  const ranks = state.completed.map((id) => rank(host, id));
  expect(ranks).toEqual([...new Set(ranks)].sort((a, b) => a - b));
  const current = state.current;
  if (current !== null)
    for (const id of state.completed)
      expect(rank(host, id)).toBeLessThan(rank(host, current));

  if (state.status === "active") {
    expect(state.position).toBeGreaterThanOrEqual(1);
    expect(state.position).toBeLessThanOrEqual(state.count);
  } else expect(state.position).toBe(0);
  if (state.status === "complete") expect(state.count).toBeGreaterThan(0);
  // The state type fixes these, so the engine must report them.
  if (state.status === "empty") {
    expect(state.count).toBe(0);
    expect(state.canBack).toBe(false);
  }

  const idle = state.pending === null && !state.disposed;
  expect(state.canNext).toBe(idle && state.current !== null);
  if (!idle) expect(state.canBack).toBe(false);
}

/** Runs one command and checks the rules every command must keep. */
async function step(
  real: Real,
  action: () => unknown,
  notifies = true,
): Promise<{ before: FlowState; after: FlowState; result: unknown }> {
  const before = real.flow.getState();
  real.seen = [];
  const result = await action();
  await settle();
  const after = real.flow.getState();
  checkState(real.host, after);
  expect(after.pending).toBeNull();
  // State is replaced only when something visible changes, and each
  // replacement notifies; disposal notifies no one.
  if (!notifies) expect(real.seen).toEqual([]);
  else {
    expect(real.seen.at(-1) ?? before).toBe(after);
    let previous = before;
    for (const seen of real.seen) {
      checkState(real.host, seen);
      expect(seen).not.toBe(previous);
      expect(seen).not.toEqual(previous);
      previous = seen;
    }
  }
  return { before, after, result };
}

class Next implements fc.AsyncCommand<Model, Real> {
  constructor(
    readonly verdict: Verdict,
    readonly afterSave: readonly boolean[] | null = null,
  ) {}
  check = () => true;
  async run(model: Model, real: Real): Promise<void> {
    real.host.verdict = this.verdict;
    real.host.afterSave = this.afterSave;
    const left = real.flow.getState().current;
    const leftApplies = left !== null && applies(real.host, left);
    const { before, after, result } = await step(real, () => real.flow.next());
    real.host.afterSave = null;
    const status = (result as { status: string }).status;
    if (model.disposed) {
      expect(status).toBe("disposed");
      return;
    }
    if (["blocked", "validation-error", "save-error"].includes(status)) {
      expect(after.current).toBe(before.current);
      expect(after.completed).toEqual(before.completed);
    }
    if (status === "advanced") expect(after.status).toBe("active");
    if (status === "completed") expect(after.status).toBe("complete");
    if (status === "no-applicable-steps") expect(after.status).toBe("empty");
    // The step left behind is completed, unless it no longer applied.
    if ((status === "advanced" || status === "completed") && leftApplies)
      expect(after.completed).toContain(left);
  }
  toString = () =>
    this.afterSave === null
      ? `next(${this.verdict})`
      : `next(${this.verdict}, save sets ${JSON.stringify(this.afterSave)})`;
}

class Back implements fc.AsyncCommand<Model, Real> {
  check = () => true;
  async run(model: Model, real: Real): Promise<void> {
    const { before, after, result } = await step(real, () => real.flow.back());
    const status = (result as { status: string }).status;
    if (model.disposed) {
      expect(status).toBe("disposed");
      return;
    }
    expect(status).toBe(before.canBack ? "moved" : "unavailable");
    if (status === "moved") expectReopened(real.host, after);
  }
  toString = () => "back()";
}

class GoTo implements fc.AsyncCommand<Model, Real> {
  constructor(readonly index: number) {}
  check = () => true;
  async run(model: Model, real: Real): Promise<void> {
    const id = real.host.ids[this.index % real.host.ids.length] ?? "";
    const allowed = real.flow.canGoTo(id);
    const { after, result } = await step(real, () => real.flow.goTo(id));
    const status = (result as { status: string }).status;
    if (model.disposed) {
      expect(status).toBe("disposed");
      return;
    }
    expect(status).toBe(allowed ? "moved" : "unavailable");
    if (status === "moved") {
      expect(after.current).toBe(id);
      expectReopened(real.host, after);
    }
  }
  toString = () => `goTo(#${String(this.index)})`;
}

/** Going back clears completion for the reopened step and every later one. */
function expectReopened(host: Host, state: FlowState): void {
  expect(state.status).toBe("active");
  const current = state.current ?? "";
  for (const id of state.completed)
    expect(rank(host, id)).toBeLessThan(rank(host, current));
}

/**
 * Where a restored journey resumes: at its saved step when that step applies
 * and every earlier step that applies is complete; otherwise at the first
 * step that applies and is incomplete. Later completions are cleared.
 */
function expectRestored(
  host: Host,
  saved: { current: string | null; completed: readonly string[] },
  state: FlowState,
): void {
  const applying = host.ids.filter((id) => applies(host, id));
  const done = new Set(saved.completed);
  const wanted = saved.current;
  const resumable =
    wanted !== null &&
    applies(host, wanted) &&
    applying.every(
      (id) => rank(host, id) >= rank(host, wanted) || done.has(id),
    );
  const current = resumable
    ? wanted
    : (applying.find((id) => !done.has(id)) ?? null);
  expect(state.current).toBe(current);
  expect(state.status).toBe(
    current !== null ? "active" : applying.length > 0 ? "complete" : "empty",
  );
  const kept = host.ids.filter(
    (id) =>
      done.has(id) &&
      (current === null || rank(host, id) < rank(host, current)),
  );
  expect(state.completed).toEqual(kept);
}

class Restore implements fc.AsyncCommand<Model, Real> {
  constructor(
    readonly current: number | null,
    readonly completed: readonly boolean[],
  ) {}
  check = () => true;
  async run(model: Model, real: Real): Promise<void> {
    const { ids } = real.host;
    const saved = {
      current:
        this.current === null ? null : (ids[this.current % ids.length] ?? null),
      completed: ids.filter((_, at) => this.completed[at] ?? false),
    };
    const snapshot = {
      schema: 1,
      flow: identity.id,
      revision: identity.revision,
      ...saved,
    };
    const { after, result } = await step(real, () =>
      real.flow.restore(snapshot),
    );
    if (model.disposed) {
      expect(result).toEqual({ status: "disposed" });
      return;
    }
    expect(result).toEqual({ status: "restored" });
    expectRestored(real.host, saved, after);
  }
  toString = () =>
    `restore(#${String(this.current)}, [${this.completed.map(Number).join("")}])`;
}

class SetEligible implements fc.AsyncCommand<Model, Real> {
  constructor(
    readonly index: number,
    readonly value: boolean,
  ) {}
  check = () => true;
  async run(_model: Model, real: Real): Promise<void> {
    const id = real.host.ids[this.index % real.host.ids.length] ?? "";
    real.host.eligible.set(id, this.value);
    // Flow reads eligibility only when it moves or restores.
    const { before, after } = await step(real, () => undefined);
    expect(after).toBe(before);
  }
  toString = () => `eligible(#${String(this.index)}, ${String(this.value)})`;
}

class RoundTrip implements fc.AsyncCommand<Model, Real> {
  check = (model: Readonly<Model>) => !model.disposed;
  run(_model: Model, real: Real): Promise<void> {
    const snapshot: FlowSnapshot = real.flow.snapshot();
    const { ids, eligible } = real.host;
    const copy = start(
      ids,
      ids.map((id) => eligible.get(id) ?? true),
    );
    const outcome = copy.flow.restore(snapshot);
    expect(outcome).toEqual({ status: "restored" });
    const restored = copy.flow.getState();
    checkState(copy.host, restored);
    expectRestored(real.host, snapshot, restored);
    copy.flow.dispose();
    return Promise.resolve();
  }
  toString = () => "snapshot() → restore() in a fresh journey";
}

class Busy implements fc.AsyncCommand<Model, Real> {
  check = (model: Readonly<Model>) => !model.disposed;
  async run(_model: Model, real: Real): Promise<void> {
    if (!real.flow.getState().canNext) return;
    // Hold validation open, then call everything while it is pending.
    const held = deferred<{ valid: true }>();
    const { flow, host } = real;
    const copy = createFlow({
      ...identity,
      steps: host.ids.map((id) => ({ id, eligible: () => applies(host, id) })),
      validate: () => held.promise,
    });
    expect(copy.restore(flow.snapshot()).status).toBe("restored");
    if (!copy.getState().canNext) {
      copy.dispose();
      return;
    }
    const running = copy.next();
    const pending = copy.getState();
    expect(pending.pending).toBe("validating");
    expect(pending.canNext).toBe(false);
    expect(pending.canBack).toBe(false);
    const busy = { status: "in-progress" };
    expect(await copy.next()).toEqual(busy);
    expect(copy.back()).toEqual(busy);
    expect(copy.goTo(host.ids[0] ?? "")).toEqual(busy);
    expect(copy.restore(flow.snapshot())).toEqual(busy);
    expect(copy.canGoTo(host.ids[0] ?? "")).toBe(false);
    held.resolve({ valid: true });
    await running;
    await settle();
    expect(copy.getState().pending).toBeNull();
    checkState(host, copy.getState());
    copy.dispose();
  }
  toString = () => "calls while validating";
}

/** Cancels a held callback; its late result must change nothing. */
class Cancel implements fc.AsyncCommand<Model, Real> {
  constructor(readonly phase: "validating" | "saving") {}
  check = (model: Readonly<Model>) => !model.disposed;
  async run(_model: Model, real: Real): Promise<void> {
    const { flow, host } = real;
    const held = deferred<{ valid: true }>();
    const hold = () => held.promise;
    const copy = createFlow({
      ...identity,
      steps: host.ids.map((id) => ({ id, eligible: () => applies(host, id) })),
      ...(this.phase === "validating"
        ? { validate: hold }
        : { save: () => hold().then(() => undefined) }),
    });
    expect(copy.restore(flow.snapshot()).status).toBe("restored");
    if (copy.getState().canNext) {
      const before = copy.getState();
      const running = copy.next();
      expect(copy.getState().pending).toBe(this.phase);
      expect(copy.cancel()).toEqual({ status: "cancelled" });
      expect(copy.getState()).toEqual(before);
      held.resolve({ valid: true });
      expect(await running).toEqual({ status: "cancelled" });
      await settle();
      expect(copy.getState()).toEqual(before);
      checkState(host, copy.getState());
    }
    copy.dispose();
  }
  toString = () => `cancel() while ${this.phase}`;
}

class Dispose implements fc.AsyncCommand<Model, Real> {
  check = () => true;
  async run(model: Model, real: Real): Promise<void> {
    await step(
      real,
      () => {
        real.flow.dispose();
      },
      false,
    );
    model.disposed = true;
    const state = real.flow.getState();
    expect(state.disposed).toBe(true);
    expect(state.canNext).toBe(false);
    expect(state.canBack).toBe(false);
    const ended = { status: "disposed" };
    expect(await real.flow.next()).toEqual(ended);
    expect(real.flow.back()).toEqual(ended);
    expect(real.flow.restore(real.flow.snapshot())).toEqual(ended);
  }
  toString = () => "dispose()";
}

const verdicts = fc.constantFrom<Verdict>(
  "valid",
  "valid",
  "valid",
  "invalid",
  "validate-throws",
  "save-throws",
);
const index = fc.nat({ max: 7 });
const commands = fc.commands(
  [
    fc
      .tuple(
        verdicts,
        fc.option(fc.array(fc.boolean(), { minLength: 6, maxLength: 6 }), {
          nil: null,
        }),
      )
      .map(([verdict, afterSave]) => new Next(verdict, afterSave)),
    fc.constant(new Back()),
    index.map((at) => new GoTo(at)),
    fc.tuple(index, fc.boolean()).map(([at, on]) => new SetEligible(at, on)),
    fc.constant(new RoundTrip()),
    fc
      .tuple(
        fc.option(index, { nil: null }),
        fc.array(fc.boolean(), { minLength: 6, maxLength: 6 }),
      )
      .map(([current, done]) => new Restore(current, done)),
    fc.constant(new Busy()),
    fc
      .constantFrom("validating" as const, "saving" as const)
      .map((phase) => new Cancel(phase)),
    fc.constant(new Dispose()),
  ],
  { maxCommands: 40 },
);

describe("Flow under random actions", () => {
  it("keeps its rules after every action", async () => {
    await fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 6 }),
        fc.array(fc.boolean(), { minLength: 6, maxLength: 6 }),
        commands,
        async (size, eligible, actions) => {
          const ids = Array.from({ length: size }, (_, at) => `s${String(at)}`);
          const setup = () => {
            const real = start(ids, eligible);
            checkState(real.host, real.flow.getState());
            return { model: { disposed: false }, real };
          };
          await fc.asyncModelRun(setup, actions);
        },
      ),
      { numRuns: 300 },
    );
  });
});
