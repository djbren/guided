/**
 * Everything a framework package would otherwise repeat: who owns the current
 * slide, moving in the direction the user asked, announcing the user's moves,
 * rescuing focus, reading the direction and settling after motion (G023).
 * An adapter passes its props in, hands over its elements, renders the view
 * and calls `rendered()` after each update.
 */
import {
  announcement as announce,
  defaultMessages,
  rootAttributes,
  slideAttributes,
  slidePhase,
} from "./attributes.js";
import type { SlideDeckAttributes, SlidePhase } from "./attributes.js";
import { attachInput, readsRightToLeft } from "./input.js";
import { settleAfterMotion } from "./motion.js";
import { createSlideDeck } from "./slide-deck.js";
import type {
  Slide,
  SlideDeckMessages,
  SlideDeckRequest,
  SlideDeckState,
} from "./types.js";

/**
 * What a framework package passes in, all of it at every change. `Id` is the
 * union of the slide IDs, inferred like `createSlideDeck`'s.
 */
export interface SlideDeckControllerProps<Id extends string = string> {
  readonly slides: readonly Slide<Id>[];
  /** Non-blank accessible name for the carousel region. */
  readonly label: string;
  /**
   * The shown slide when the host owns it; the deck then only asks to move.
   * Undefined means the deck owns it.
   */
  readonly current?: NoInfer<Id> | null | undefined;
  /** Default "fade". */
  readonly transition?: string | undefined;
  readonly loop?: boolean | undefined;
  readonly canNext?: boolean | undefined;
  readonly canPrevious?: boolean | undefined;
  /** Whether swipes move; default true. */
  readonly swipe?: boolean | undefined;
  /** The words Slides writes or has read aloud; any left out stay English. */
  readonly messages?: Partial<SlideDeckMessages> | undefined;
}

export interface SlideDeckControllerOptions<
  Id extends string = string,
> extends SlideDeckControllerProps<Id> {
  /** Unique in the page; the root's ID, and the base of the viewport's. */
  readonly id: string;
  /**
   * A move the user asked for, with the slide it would show. The adapter
   * turns it into its framework's events.
   */
  readonly onRequest?: (
    request: SlideDeckRequest<NoInfer<Id>>,
    target: NoInfer<Id>,
  ) => void;
}

/** One slide on screen: the current one, and the outgoing one while moving. */
export interface SlideDeckViewSlide<Id extends string = string> {
  readonly slide: Slide<Id>;
  /** This slide's one-based position. */
  readonly position: number;
  readonly count: number;
  readonly phase: SlidePhase;
  readonly attributes: SlideDeckAttributes;
}

/** Everything an adapter renders; replaced only when something visible changes. */
export interface SlideDeckView<Id extends string = string> {
  readonly state: SlideDeckState<Id>;
  readonly rootId: string;
  readonly viewportId: string;
  readonly rootAttributes: SlideDeckAttributes;
  /** In declaration order. */
  readonly slides: readonly SlideDeckViewSlide<Id>[];
  /** The host's words over the defaults. */
  readonly messages: SlideDeckMessages;
  /** The visible position, such as "2 of 5". */
  readonly positionText: string;
  /** For the live region: the last move the user made, once it is shown. */
  readonly announcement: string;
}

/** A running deck for a framework package. Methods are safe to destructure. */
export interface SlideDeckController<Id extends string = string> {
  readonly getView: () => SlideDeckView<Id>;
  /** Notifies synchronously after each change to the view. */
  readonly subscribe: (listener: () => void) => () => void;
  /** Takes every prop at each change; only what changed is applied. */
  readonly configure: (props: SlideDeckControllerProps<Id>) => void;
  /** A move the user asked for, from a control, key or swipe. */
  readonly request: (request: SlideDeckRequest<Id>) => void;
  /**
   * Starts keys and swipes on the root and lets the controller manage focus
   * and motion in the viewport. Returns a function that stops both.
   */
  readonly attach: (root: HTMLElement, viewport: HTMLElement) => () => void;
  /** Call after each update to the page; extra calls do nothing. */
  readonly rendered: () => void;
  readonly dispose: () => void;
}

type Requested = SlideDeckRequest & { readonly target: string };
const noRequest: Requested = { type: "go", id: "", target: "" };

function sameSlides(a: readonly Slide[], b: readonly Slide[]): boolean {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length)
    return false;
  return a.every((slide, at) => {
    const other = b[at];
    return slide?.id === other?.id && slide?.label === other?.label;
  });
}

/** Words compared by value, so words changed in place are noticed. */
function sameWords(
  a: Partial<SlideDeckMessages>,
  b: Partial<SlideDeckMessages> | undefined,
): boolean {
  const next = b ?? {};
  const keys = new Set([...Object.keys(a), ...Object.keys(next)]);
  return [...keys].every(
    (key) =>
      a[key as keyof SlideDeckMessages] ===
      next[key as keyof SlideDeckMessages],
  );
}

function copySlides(slides: readonly Slide[]): readonly Slide[] {
  return Array.isArray(slides)
    ? slides.map((slide) => ({ id: slide?.id, label: slide?.label }))
    : slides;
}

/**
 * Starts a deck for a framework package. Slide IDs are inferred from the
 * slides, like `createSlideDeck`'s.
 */
export function createSlideDeckController<const Id extends string = string>(
  options: SlideDeckControllerOptions<Id>,
): SlideDeckController<Id> {
  // The controller only ever hands back the host's own IDs, so narrowing the
  // string-typed controller to `Id` is sound.
  return createController(
    options as unknown as SlideDeckControllerOptions,
  ) as unknown as SlideDeckController<Id>;
}

function createController(
  options: SlideDeckControllerOptions,
): SlideDeckController {
  const { id, onRequest } = options;
  let props: SlideDeckControllerProps = options;
  let slides = copySlides(options.slides);
  let words: Partial<SlideDeckMessages> = { ...options.messages };
  const deck = createSlideDeck({
    slides: options.slides,
    ...(options.current === undefined ? {} : { current: options.current }),
    loop: options.loop ?? false,
    canNext: options.canNext ?? true,
    canPrevious: options.canPrevious ?? true,
  });

  let requested = noRequest;
  let announcement = "";
  /** Read at each move, so the transition follows a direction that changes. */
  let rightToLeft = false;
  let root: HTMLElement | undefined;
  let viewport: HTMLElement | undefined;
  let detachInput: (() => void) | undefined;
  let cancelMotion: (() => void) | undefined;
  /** A move waiting for the page to render: whether to rescue focus. */
  let awaiting: { readonly rescue: boolean } | undefined;
  /** The move being watched, as "moving" plus the current slide. */
  let moving: string | false = false;
  let disposed = false;
  /** Counts attachments, so a stale detach cannot undo a newer one. */
  let attachments = 0;
  /** Counts rebuilds, so configure knows whether the view is current. */
  let builds = 0;
  const listeners = new Set<() => void>();
  let view = build();

  function build(): SlideDeckView {
    const state = deck.getState();
    const messages = { ...defaultMessages, ...props.messages };
    const shown =
      state.validity === "valid"
        ? state.slides.filter(
            (slide) => slide.id === state.leaving || slide.id === state.current,
          )
        : [];
    return {
      state,
      rootId: id,
      viewportId: `${id}-viewport`,
      rootAttributes: rootAttributes(state, {
        label: props.label,
        transition: props.transition ?? "fade",
        messages,
        rightToLeft,
      }),
      slides: shown.map((slide) => ({
        slide,
        position: state.slides.indexOf(slide) + 1,
        count: state.count,
        phase: slidePhase(state, slide.id),
        attributes: slideAttributes(state, slide.id, messages),
      })),
      messages,
      positionText: messages.position(state.position, state.count),
      announcement,
    };
  }

  function refresh(): void {
    builds += 1;
    view = build();
    for (const listener of [...listeners]) listener();
  }

  /** This deck's slides with an attribute, not those of a deck inside one. */
  function own(attribute: string): Element[] {
    return [...(viewport?.children ?? [])].filter((slide) =>
      slide.hasAttribute(attribute),
    );
  }

  function changed(before: SlideDeckState, now: SlideDeckState): void {
    if (now.current === requested.target && now.current !== before.current) {
      requested = noRequest;
      announcement = announce(now, props.messages);
    }
    const key = now.phase === "moving" && now.current;
    if (key === moving) return;
    moving = key;
    cancelMotion?.();
    cancelMotion = undefined;
    awaiting = undefined;
    if (now.phase !== "moving" || !root) return;
    rightToLeft = readsRightToLeft(root);
    // Before rendering, while the outgoing slide is still focusable: browsers
    // drop focus from an element as soon as it becomes inert.
    const outgoing = own("data-slides-slide").find(
      (slide) => slide.getAttribute("data-slides-slide") === now.leaving,
    );
    awaiting = {
      rescue: outgoing?.contains(document.activeElement) ?? false,
    };
  }

  let state = deck.getState();
  const unsubscribe = deck.subscribe(() => {
    const before = state;
    state = deck.getState();
    changed(before, state);
    refresh();
  });

  function request(input: SlideDeckRequest): void {
    if (disposed) return;
    const target = deck.request(input);
    if (target === null) return;
    requested = { ...input, target };
    onRequest?.(input, target);
    if (props.current !== undefined) return;
    if (input.type === "go") deck.go(input.id);
    else deck[input.type]();
  }

  function configure(next: SlideDeckControllerProps): void {
    if (disposed) return;
    const before = props;
    const built = builds;
    props = next;
    const options =
      !sameSlides(slides, next.slides) ||
      before.loop !== next.loop ||
      before.canNext !== next.canNext ||
      before.canPrevious !== next.canPrevious;
    const looks =
      before.label !== next.label ||
      before.transition !== next.transition ||
      !sameWords(words, next.messages);
    words = { ...next.messages };
    if (options) {
      slides = copySlides(next.slides);
      // Applying options refreshes the view through the deck's subscription.
      deck.configure({
        slides: next.slides,
        loop: next.loop ?? false,
        canNext: next.canNext ?? true,
        canPrevious: next.canPrevious ?? true,
      });
    }
    const value = next.current;
    if (value !== undefined && value !== deck.getState().current) {
      const { type, target } = requested;
      const moved =
        value !== null &&
        (target === value && type !== "go" ? deck[type]() : deck.show(value));
      if (!moved) deck.configure({ current: value });
    }
    // The deck refreshes the view when its state changes; anything else
    // visible that changed, such as the label or the words, needs a rebuild.
    if ((looks || options) && builds === built) refresh();
  }

  function rendered(): void {
    const pending = awaiting;
    if (!pending || !viewport) return;
    awaiting = undefined;
    if (pending.rescue) viewport.focus({ preventScroll: true });
    cancelMotion = settleAfterMotion(own("data-slides-phase"), () => {
      cancelMotion = undefined;
      deck.settle();
    });
  }

  function detach(): void {
    attachments += 1;
    detachInput?.();
    detachInput = undefined;
    cancelMotion?.();
    cancelMotion = undefined;
    root = undefined;
    viewport = undefined;
  }

  function attach(rootElement: HTMLElement, viewportElement: HTMLElement) {
    detach();
    if (disposed) return () => undefined;
    root = rootElement;
    viewport = viewportElement;
    detachInput = attachInput(rootElement, {
      getState: deck.getState,
      request,
      swipe: () => props.swipe ?? true,
    });
    // A move that began while detached settles after the next render.
    if (deck.getState().phase === "moving") awaiting = { rescue: false };
    attachments += 1;
    const attachment = attachments;
    return () => {
      if (attachment === attachments) detach();
    };
  }

  return {
    getView: () => view,
    subscribe: (listener) => {
      if (typeof listener !== "function")
        throw new TypeError("subscribe requires a function.");
      if (disposed) return () => undefined;
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    configure,
    request,
    attach,
    rendered,
    dispose: () => {
      if (disposed) return;
      disposed = true;
      detach();
      unsubscribe();
      deck.dispose();
      listeners.clear();
    },
  };
}
