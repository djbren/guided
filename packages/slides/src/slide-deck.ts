/** Slides' slide state and moves. Behaviour follows docs/design.md. */
import type {
  SlideDeckStore,
  SlideDeckDirection,
  SlideDeckOptions,
  SlideDeckRequest,
  Slide,
  SlideDeckState,
  SlideDeckValidity,
} from "./types.js";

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

/** Creates a Slides over ordered slide declarations. */
export function createSlideDeck(options: SlideDeckOptions): SlideDeckStore {
  let declared = readSlides(options.slides);
  let current: string | null =
    options.current === undefined
      ? (declared.slides[0]?.id ?? null)
      : options.current;
  let loop = options.loop ?? false;
  let allowNext = options.canNext ?? true;
  let allowPrevious = options.canPrevious ?? true;
  let leaving: string | null = null;
  let direction: SlideDeckDirection | null = null;
  let disposed = false;
  const listeners = new Set<() => void>();

  function index(): number {
    return current === null
      ? -1
      : declared.slides.findIndex((slide) => slide.id === current);
  }

  function validity(): SlideDeckValidity {
    if (declared.diagnostics.length) return "invalid-slides";
    if (declared.slides.length === 0 && current === null) return "empty";
    return index() === -1 ? "invalid-current" : "valid";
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
    const kind = validity();
    const at = index();
    const diagnostics =
      kind === "invalid-current"
        ? [
            `The current slide ${JSON.stringify(current)} is not declared; choose a declared ID${declared.slides.length ? "" : " or null"}.`,
          ]
        : declared.diagnostics;
    return Object.freeze({
      slides: Object.freeze([...declared.slides]),
      current,
      currentSlide: declared.slides[at] ?? null,
      position: at + 1,
      count: declared.slides.length,
      validity: kind,
      diagnostics: Object.freeze([...diagnostics]),
      canNext: allowNext && neighbour(1) !== undefined,
      canPrevious: allowPrevious && neighbour(-1) !== undefined,
      phase: leaving === null ? "idle" : "moving",
      leaving,
      direction,
    });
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
    leaving = from === -1 ? null : current;
    direction = from === -1 ? null : (travel ?? towards(id, from));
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
    leaving = null;
    direction = null;
    commit();
  }

  function configure(changes: Partial<SlideDeckOptions>): void {
    if (disposed) return;
    if (changes.current !== undefined) current = changes.current;
    if (changes.slides !== undefined) declared = readSlides(changes.slides);
    if (changes.loop !== undefined) loop = changes.loop;
    if (changes.canNext !== undefined) allowNext = changes.canNext;
    if (changes.canPrevious !== undefined) allowPrevious = changes.canPrevious;
    leaving = null;
    direction = null;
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
