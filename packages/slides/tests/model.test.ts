/**
 * Model-based tests: random sequences of moves, requests, settles,
 * configuration changes and disposal, each checked against a plain model of
 * what the deck should show and when it should notify.
 */
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { createSlideDeck } from "../src/index.js";
import type {
  Slide,
  SlideDeckDirection,
  SlideDeckOptions,
  SlideDeckState,
  SlideDeckStore,
} from "../src/index.js";

const pool = ["a", "b", "c", "d", "e"] as const;
/** IDs a move can name: every declarable one and one never declared. */
const targets = [...pool, "zz"] as const;

/** What the deck should show. `slides` is null for invalid declarations. */
interface Model {
  slides: readonly Slide[] | null;
  current: string | null;
  loop: boolean;
  allowNext: boolean;
  allowPrevious: boolean;
  leaving: string | null;
  direction: SlideDeckDirection | null;
  disposed: boolean;
}

interface Real {
  readonly deck: SlideDeckStore;
  /** The state seen at each notification since the last command. */
  seen: SlideDeckState[];
}

// Declarations

/** A slide list, with labels that vary so a relabel is a visible change. */
const validSlides = fc
  .uniqueArray(fc.constantFrom(...pool), { maxLength: pool.length })
  .chain((ids) =>
    fc.tuple(
      fc.constant(ids),
      fc.array(fc.boolean(), { minLength: ids.length, maxLength: ids.length }),
    ),
  )
  .map(([ids, loud]) =>
    ids.map((id, at) => ({ id, label: loud[at] ? id.toUpperCase() : id })),
  );

/** A list with one fault: a repeated ID, a reserved ID or a blank label. */
const invalidSlides = fc
  .tuple(validSlides, fc.constantFrom("repeat", "reserved", "blank"))
  .map(([slides, fault]) => {
    const first = slides[0] ?? { id: "a", label: "a" };
    if (fault === "reserved")
      return [...slides, { id: "slide", label: "Reserved" }];
    if (fault === "repeat") return [first, ...slides, first];
    return [...slides, { id: "zz", label: "  " }];
  });

/** Declarations the deck accepts, or null when it must reject them. */
const declarations = fc.oneof(
  {
    arbitrary: validSlides.map((slides) => ({ slides, valid: true })),
    weight: 4,
  },
  {
    arbitrary: invalidSlides.map((slides) => ({ slides, valid: false })),
    weight: 1,
  },
);

const currents = fc.constantFrom<string | null>(...targets, null);

// The model's rules

function list(model: Model): readonly Slide[] {
  return model.slides ?? [];
}

function at(model: Model): number {
  return model.current === null
    ? -1
    : list(model).findIndex((slide) => slide.id === model.current);
}

/** The slide one place away, wrapping only with loop, never the current one. */
function beside(model: Model, step: 1 | -1): string | undefined {
  const slides = list(model);
  const from = at(model);
  if (from === -1) return undefined;
  let to = from + step;
  if (to < 0 || to >= slides.length) {
    if (!model.loop) return undefined;
    to = to < 0 ? slides.length - 1 : 0;
  }
  const id = slides[to]?.id;
  return id === model.current ? undefined : id;
}

function canMove(model: Model, step: 1 | -1): boolean {
  const allowed = step === 1 ? model.allowNext : model.allowPrevious;
  return allowed && beside(model, step) !== undefined;
}

/** Where a move would go, as `request()` should report it. */
function target(
  model: Model,
  move: "next" | "previous" | { readonly go: string },
): string | null {
  if (model.disposed) return null;
  if (move === "next")
    return canMove(model, 1) ? (beside(model, 1) ?? null) : null;
  if (move === "previous")
    return canMove(model, -1) ? (beside(model, -1) ?? null) : null;
  const declared = list(model).some((slide) => slide.id === move.go);
  return declared && move.go !== model.current ? move.go : null;
}

/** The direction of a jump: a loop neighbour keeps its side, otherwise by order. */
function towards(model: Model, id: string): SlideDeckDirection {
  if (model.loop && beside(model, 1) === id) return "next";
  if (model.loop && beside(model, -1) === id) return "previous";
  const order = list(model).map((slide) => slide.id);
  return order.indexOf(id) > at(model) ? "next" : "previous";
}

/** Moves the model to `id`, starting a transition when there is a slide to leave. */
function arrive(model: Model, id: string, travel?: SlideDeckDirection): void {
  const from = at(model);
  model.leaving = from === -1 ? null : model.current;
  model.direction = from === -1 ? null : (travel ?? towards(model, id));
  model.current = id;
}

/** The fields to compare, typed loosely so the model shares none of the union's rules. */
function expected(
  model: Model,
): Partial<Record<keyof SlideDeckState, unknown>> {
  const slides = list(model);
  const from = at(model);
  const validity =
    model.slides === null
      ? "invalid-slides"
      : slides.length === 0 && model.current === null
        ? "empty"
        : from === -1
          ? "invalid-current"
          : "valid";
  return {
    slides,
    current: model.current,
    currentSlide: slides[from] ?? null,
    position: from + 1,
    count: slides.length,
    validity,
    canNext: canMove(model, 1),
    canPrevious: canMove(model, -1),
    phase: model.leaving === null ? "idle" : "moving",
    leaving: model.leaving,
    direction: model.direction,
  };
}

/** Everything a listener could tell apart; the rest is derived from it. */
function visible(state: SlideDeckState): unknown {
  return [
    state.slides,
    state.current,
    state.validity,
    state.diagnostics,
    state.canNext,
    state.canPrevious,
    state.phase,
    state.leaving,
    state.direction,
  ];
}

/**
 * Runs one action and checks the deck against the model: the state it shows,
 * that it is frozen, and that it notifies once exactly when something visible
 * changed.
 */
function step(model: Model, real: Real, action: () => void): void {
  const before = real.deck.getState();
  real.seen = [];
  action();
  const after = real.deck.getState();
  expect(after).toEqual(expect.objectContaining(expected(model)));
  // The design's state diagram: only a valid deck moves, and leaving and
  // direction are set exactly while it does.
  const moving = after.phase === "moving";
  if (moving) expect(after.validity).toBe("valid");
  expect(after.leaving !== null).toBe(moving);
  expect(after.direction !== null).toBe(moving);
  expect(Object.isFrozen(after)).toBe(true);
  expect(Object.isFrozen(after.slides)).toBe(true);
  expect(after.diagnostics.length > 0).toBe(
    after.validity === "invalid-slides" || after.validity === "invalid-current",
  );
  const changed = !Object.is(after, before);
  expect(changed).toBe(
    JSON.stringify(visible(after)) !== JSON.stringify(visible(before)),
  );
  expect(real.seen).toEqual(changed && !model.disposed ? [after] : []);
  if (model.disposed) expect(changed).toBe(false);
}

// Commands

type Command = fc.Command<Model, Real>;

class Step implements Command {
  constructor(readonly way: "next" | "previous") {}
  check = () => true;
  run(model: Model, real: Real): void {
    step(model, real, () => {
      const wanted = target(model, this.way);
      expect(real.deck.request({ type: this.way })).toBe(wanted);
      const moved =
        this.way === "next" ? real.deck.next() : real.deck.previous();
      expect(moved).toBe(wanted !== null);
      if (wanted !== null) arrive(model, wanted, this.way);
    });
  }
  toString = () => `${this.way}()`;
}

class Jump implements Command {
  constructor(
    readonly id: string,
    readonly by: "go" | "show",
  ) {}
  check = () => true;
  run(model: Model, real: Real): void {
    step(model, real, () => {
      const wanted = target(model, { go: this.id });
      expect(real.deck.request({ type: "go", id: this.id })).toBe(wanted);
      const moved =
        this.by === "go" ? real.deck.go(this.id) : real.deck.show(this.id);
      expect(moved).toBe(wanted !== null);
      if (wanted !== null) arrive(model, wanted);
    });
  }
  toString = () => `${this.by}(${JSON.stringify(this.id)})`;
}

class Settle implements Command {
  check = () => true;
  run(model: Model, real: Real): void {
    step(model, real, () => {
      real.deck.settle();
      if (model.disposed) return;
      model.leaving = null;
      model.direction = null;
    });
  }
  toString = () => "settle()";
}

interface Changes {
  readonly slides?: {
    readonly slides: readonly Slide[];
    readonly valid: boolean;
  };
  readonly current?: string | null;
  readonly loop?: boolean;
  readonly canNext?: boolean;
  readonly canPrevious?: boolean;
}

class Configure implements Command {
  constructor(readonly changes: Changes) {}
  check = () => true;
  run(model: Model, real: Real): void {
    const { slides, ...rest } = this.changes;
    step(model, real, () => {
      real.deck.configure(slides ? { ...rest, slides: slides.slides } : rest);
      if (model.disposed) return;
      if (rest.current !== undefined) model.current = rest.current;
      if (slides) model.slides = slides.valid ? slides.slides : null;
      if (rest.loop !== undefined) model.loop = rest.loop;
      if (rest.canNext !== undefined) model.allowNext = rest.canNext;
      if (rest.canPrevious !== undefined)
        model.allowPrevious = rest.canPrevious;
      model.leaving = null;
      model.direction = null;
    });
  }
  toString = () => `configure(${JSON.stringify(this.changes)})`;
}

/** Redeclares the same slides with one label changed, as a host relabelling would. */
class Relabel implements Command {
  constructor(readonly index: number) {}
  check = (model: Readonly<Model>) => list(model).length > 0;
  run(model: Model, real: Real): void {
    const slides = list(model).map((slide, at) =>
      at === this.index % list(model).length
        ? { ...slide, label: `${slide.label}!` }
        : slide,
    );
    step(model, real, () => {
      real.deck.configure({ slides });
      if (model.disposed) return;
      model.slides = slides;
      model.leaving = null;
      model.direction = null;
    });
  }
  toString = () => `relabel(#${String(this.index)})`;
}

class Dispose implements Command {
  check = () => true;
  run(model: Model, real: Real): void {
    step(model, real, () => {
      real.deck.dispose();
      model.disposed = true;
    });
  }
  toString = () => "dispose()";
}

const commands = fc.commands(
  [
    fc.constantFrom("next", "previous").map((way) => new Step(way)),
    fc
      .tuple(fc.constantFrom(...targets), fc.constantFrom("go", "show"))
      .map(([id, by]) => new Jump(id, by)),
    fc.constant(new Settle()),
    fc
      .record(
        {
          slides: declarations,
          current: currents,
          loop: fc.boolean(),
          canNext: fc.boolean(),
          canPrevious: fc.boolean(),
        },
        { requiredKeys: [] },
      )
      .map((changes) => new Configure(changes)),
    fc.nat({ max: pool.length - 1 }).map((index) => new Relabel(index)),
    fc.constant(new Dispose()),
  ],
  { maxCommands: 50 },
);

const options = fc.record({
  slides: declarations,
  current: fc.option(currents, { nil: undefined }),
  loop: fc.option(fc.boolean(), { nil: undefined }),
  canNext: fc.option(fc.boolean(), { nil: undefined }),
  canPrevious: fc.option(fc.boolean(), { nil: undefined }),
});

describe("SlideDeck under random actions", () => {
  it("shows what the model predicts after every action", async () => {
    await fc.assert(
      fc.property(options, commands, (initial, actions) => {
        const setup = () => {
          const given: SlideDeckOptions = {
            slides: initial.slides.slides,
            ...(initial.current === undefined
              ? {}
              : { current: initial.current }),
            ...(initial.loop === undefined ? {} : { loop: initial.loop }),
            ...(initial.canNext === undefined
              ? {}
              : { canNext: initial.canNext }),
            ...(initial.canPrevious === undefined
              ? {}
              : { canPrevious: initial.canPrevious }),
          };
          const model: Model = {
            slides: initial.slides.valid ? initial.slides.slides : null,
            current: null,
            loop: initial.loop ?? false,
            allowNext: initial.canNext ?? true,
            allowPrevious: initial.canPrevious ?? true,
            leaving: null,
            direction: null,
            disposed: false,
          };
          model.current =
            initial.current === undefined
              ? (list(model)[0]?.id ?? null)
              : initial.current;
          const deck = createSlideDeck(given);
          const real: Real = { deck, seen: [] };
          deck.subscribe(() => {
            real.seen.push(deck.getState());
          });
          expect(deck.getState()).toEqual(
            expect.objectContaining(expected(model)),
          );
          return { model, real };
        };
        fc.modelRun(setup, actions);
      }),
      { numRuns: 300 },
    );
  });
});
