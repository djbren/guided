/** Slides' slide state and moves. */
import type {
  SlideDeckStore,
  SlideDeckDirection,
  SlideDeckOptions,
  SlideDeckRequest,
  Slide,
  SlideDeckState,
} from "./types.js";

/** The running transition; both parts exist exactly while moving. */
interface Transition {
  readonly leaving: string;
  readonly direction: SlideDeckDirection;
}

/** What every state without a shown slide reports. */
const unshown = {
  currentSlide: null,
  position: 0,
  canNext: false,
  canPrevious: false,
  phase: "idle",
  leaving: null,
  direction: null,
} as const;

const reserved = new Set(["slide", "empty", "default"]);

/** Validates declarations; invalid input yields diagnostics and no slides. */
function readSlides(input: unknown): {
  readonly slides: readonly Slide[];
  readonly diagnostics: readonly string[];
} {
  if (!Array.isArray(input))
    return { slides: [], diagnostics: ["slides must be an array."] };
  const diagnostics: string[] = [];
  const slides: Slide[] = [];
  const seen = new Set<string>();
  for (const [index, entry] of (input as unknown[]).entries()) {
    const { id, label } = (
      typeof entry === "object" && entry !== null ? entry : {}
    ) as { id?: unknown; label?: unknown };
    const at = `Slide ${String(index)}`;
    if (typeof id !== "string" || id === "")
      diagnostics.push(`${at} needs a non-empty string ID.`);
    else if (seen.has(id))
      diagnostics.push(`${at} repeats the ID ${JSON.stringify(id)}.`);
    else if (reserved.has(id))
      diagnostics.push(`${at} uses the reserved ID ${JSON.stringify(id)}.`);
    if (typeof label !== "string" || label.trim() === "")
      diagnostics.push(`${at} needs a non-blank label.`);
    if (typeof id === "string") seen.add(id);
    if (typeof id === "string" && typeof label === "string")
      slides.push(Object.freeze({ id, label }));
  }
  return diagnostics.length
    ? { slides: [], diagnostics }
    : { slides, diagnostics };
}

function same(a: SlideDeckState, b: SlideDeckState): boolean {
  return (
    a.current === b.current &&
    a.validity === b.validity &&
    a.canNext === b.canNext &&
    a.canPrevious === b.canPrevious &&
    a.phase === b.phase &&
    a.leaving === b.leaving &&
    a.direction === b.direction &&
    a.slides.length === b.slides.length &&
    a.slides.every((slide, i) => {
      const other = b.slides[i];
      return slide.id === other?.id && slide.label === other.label;
    }) &&
    a.diagnostics.length === b.diagnostics.length &&
    a.diagnostics.every((message, i) => message === b.diagnostics[i])
  );
}

/**
 * Starts a deck. Slide IDs are inferred from slides declared inline or
 * `as const`, so a mistyped ID fails to compile; slides built at run time give
 * `string`.
 */
export function createSlideDeck<const Id extends string = string>(
  options: SlideDeckOptions<Id>,
): SlideDeckStore<Id> {
  // The store only ever hands back the host's own IDs, so narrowing the
  // string-typed store to `Id` is sound.
  return createStore(options) as unknown as SlideDeckStore<Id>;
}

function createStore(options: SlideDeckOptions): SlideDeckStore {
  let declared = readSlides(options.slides);
  let current: string | null =
    options.current === undefined
      ? (declared.slides[0]?.id ?? null)
      : options.current;
  let loop = options.loop ?? false;
  let allowNext = options.canNext ?? true;
  let allowPrevious = options.canPrevious ?? true;
  let transition: Transition | null = null;
  let disposed = false;
  const listeners = new Set<() => void>();

  function index(): number {
    return current === null
      ? -1
      : declared.slides.findIndex((slide) => slide.id === current);
  }

  /** The neighbour in a direction, honouring loop, or undefined. */
  function neighbour(step: 1 | -1): string | undefined {
    const at = index();
    const count = declared.slides.length;
    if (at === -1) return undefined;
    let target = at + step;
    if (loop) target = (target + count) % count;
    const id = declared.slides[target]?.id;
    return id === current ? undefined : id;
  }

  function view(): SlideDeckState {
    const slides = Object.freeze([...declared.slides]);
    const count = slides.length;
    if (declared.diagnostics.length)
      return Object.freeze({
        ...unshown,
        validity: "invalid-slides",
        slides,
        current,
        count: 0,
        diagnostics: Object.freeze([...declared.diagnostics]),
      });
    const at = index();
    const currentSlide = slides[at];
    if (currentSlide === undefined) {
      if (current === null && count === 0)
        return Object.freeze({
          ...unshown,
          validity: "empty",
          slides,
          current,
          count,
          diagnostics: Object.freeze([]),
        });
      return Object.freeze({
        ...unshown,
        validity: "invalid-current",
        slides,
        current,
        count,
        diagnostics: Object.freeze([
          `The current slide ${JSON.stringify(current)} is not declared; choose a declared ID${count ? "" : " or null"}.`,
        ]),
      });
    }
    const shown = {
      validity: "valid",
      slides,
      current: currentSlide.id,
      currentSlide,
      position: at + 1,
      count,
      diagnostics: Object.freeze([]),
      canNext: allowNext && neighbour(1) !== undefined,
      canPrevious: allowPrevious && neighbour(-1) !== undefined,
    } as const;
    return transition === null
      ? Object.freeze({
          ...shown,
          phase: "idle",
          leaving: null,
          direction: null,
        })
      : Object.freeze({ ...shown, phase: "moving", ...transition });
  }

  let state = view();

  function commit(): void {
    const candidate = view();
    if (same(candidate, state)) return;
    state = candidate;
    const errors: unknown[] = [];
    for (const listener of [...listeners]) {
      try {
        listener();
      } catch (error) {
        errors.push(error);
      }
    }
    if (errors.length === 1) throw errors[0];
    if (errors.length > 1)
      throw new AggregateError(errors, "SlideDeck listeners threw.");
  }

  function request(input: SlideDeckRequest): string | null {
    if (disposed) return null;
    if (input.type === "next")
      return state.canNext ? (neighbour(1) ?? null) : null;
    if (input.type === "previous")
      return state.canPrevious ? (neighbour(-1) ?? null) : null;
    const declaredTarget = declared.slides.some(
      (slide) => slide.id === input.id,
    );
    return declaredTarget && input.id !== current ? input.id : null;
  }

  /** The direction from the current slide to `target`, wrapping only with loop. */
  function towards(target: string, at: number): SlideDeckDirection {
    if (loop && neighbour(1) === target) return "next";
    if (loop && neighbour(-1) === target) return "previous";
    const to = declared.slides.findIndex((slide) => slide.id === target);
    return to > at ? "next" : "previous";
  }

  /** Moves to `id`; `travel` is the requested direction, when there is one. */
  function show(id: string, travel?: SlideDeckDirection): boolean {
    if (disposed || id === current) return false;
    if (!declared.slides.some((slide) => slide.id === id)) return false;
    const from = index();
    // From an invalid current there is nothing to transition from.
    transition =
      from === -1 || current === null
        ? null
        : { leaving: current, direction: travel ?? towards(id, from) };
    current = id;
    commit();
    return true;
  }

  function move(input: SlideDeckRequest): boolean {
    const target = request(input);
    if (target === null) return false;
    return input.type === "go" ? show(target) : show(target, input.type);
  }

  function settle(): void {
    if (disposed) return;
    transition = null;
    commit();
  }

  function configure(changes: Partial<SlideDeckOptions>): void {
    if (disposed) return;
    if (changes.current !== undefined) current = changes.current;
    if (changes.slides !== undefined) declared = readSlides(changes.slides);
    if (changes.loop !== undefined) loop = changes.loop;
    if (changes.canNext !== undefined) allowNext = changes.canNext;
    if (changes.canPrevious !== undefined) allowPrevious = changes.canPrevious;
    transition = null;
    commit();
  }

  function subscribe(listener: () => void): () => void {
    if (typeof listener !== "function")
      throw new TypeError("subscribe requires a function.");
    if (disposed) return () => undefined;
    const entry = () => {
      listener();
    };
    listeners.add(entry);
    return () => {
      listeners.delete(entry);
    };
  }

  return {
    getState: () => state,
    subscribe,
    configure,
    request,
    show: (id) => show(id),
    next: () => move({ type: "next" }),
    previous: () => move({ type: "previous" }),
    go: (id) => move({ type: "go", id }),
    settle,
    dispose: () => {
      disposed = true;
      listeners.clear();
    },
  };
}
