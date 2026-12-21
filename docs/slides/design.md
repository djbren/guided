# Design

Slides' canonical product and behaviour specification, locked with the owner
on 30 November 2026 from decisions S001–S032. Changes need an owner decision
recorded in [decisions.md](decisions.md).

## Boundary

- Slides shows **slides** one at a time, in order, with transitions (S001). A
  slide can be an image, a block of content or anything else the host renders.
- The host owns slide content and any progression rules. Slides has no
  validation, eligibility or saving; a flow engine such as Flow drives it
  through props and events.
- Vocabulary: **slide** (Slides), **step** (Flow), **page** (a host screen).
- Slides renders no branding, logo or attribution.

## Packages

- `@guided-ui/slides` (`packages/slides`): the framework-neutral core and
  `style.css`. It imports nothing outside itself (S019, S020).
- `@guided-ui/slides-vue` (`packages/slides-vue`): the `<SlideDeck>` and
  `<SlideControls>` components. It depends on exactly the same core version,
  re-exports the core types its props, events and slots use (`Slide`,
  `SlideDeckMessages`, `SlidePhase` and `SlideDeckValidity`, S046) and
  `style.css`, and has Vue 3.5.2 or later as a peer.
- JavaScript never imports or injects CSS (S020). Vue is the only framework
  in the first version (S023).

## Slides

- A slide is declared as `{ id, label }` (`Slide`). IDs are exact,
  non-empty and unique; labels are non-blank accessible names (S005).
- Slide IDs are checked by TypeScript (S045). `createSlideDeck`,
  `createSlideDeckController` and `<SlideDeck>` infer them from the slides,
  falling back to `string` for slides built at run time, and every type that
  carries an ID takes them. `current` is checked against the IDs but never
  widens them.
- `slide`, `empty` and `default` are reserved IDs, because they are slot names
  in the Vue package.
- Declarations are copied and frozen on every change. Invalid declarations
  never produce a partial list.

## Core

`createSlideDeck(options)` returns a store with the same contract as Flow's
engine: immutable state, synchronous `subscribe`, and methods that are safe to
destructure.

```ts
createSlideDeck({ slides, current?, loop?, canNext?, canPrevious? }): SlideDeckStore
```

| Member                           | Behaviour                                                                                                                                                                                  |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `getState()`                     | The current `SlideDeckState`.                                                                                                                                                              |
| `subscribe(listener)`            | Notifies synchronously after each visible change; returns an unsubscribe function.                                                                                                         |
| `configure(options)`             | Applies new `slides`, `loop`, `canNext` or `canPrevious` as reactive props change, settling any transition. A `current` is set exactly, without a transition, even when undeclared (S034). |
| `request(kind)`                  | Returns the slide a `SlideDeckRequest` would show, or `null` when it is unavailable. It never moves.                                                                                       |
| `show(id)`                       | Moves to `id`, works out the direction and starts a transition. Returns whether it moved (S033).                                                                                           |
| `next()`, `previous()`, `go(id)` | Shorthand for `show(request(...))`; `next` and `previous` keep their own direction.                                                                                                        |
| `settle()`                       | Ends the running transition.                                                                                                                                                               |
| `dispose()`                      | Idempotent. Stops notifications; reads stay safe.                                                                                                                                          |

A `SlideDeckRequest` is `{ type: "next" }`, `{ type: "previous" }` or
`{ type: "go", id }`. Separating `request` from `show` is what lets a component
hand a request to its parent instead of applying it (S006).

### State

The state is an immutable object, replaced only when something visible changes.
`SlideDeckState` is a union on `validity` and `phase` (S038), so checking either
narrows the fields that are fixed with it:

| Field                    | `valid`                 | `invalid-current`         | `empty` | `invalid-slides`    |
| ------------------------ | ----------------------- | ------------------------- | ------- | ------------------- |
| `slides`                 | the frozen declarations | the frozen declarations   | none    | none                |
| `current`                | the shown slide's ID    | the unknown ID, or `null` | `null`  | as given, or `null` |
| `currentSlide`           | the shown slide         | `null`                    | `null`  | `null`              |
| `position`               | one-based               | `0`                       | `0`     | `0`                 |
| `count`                  | number of slides        | number of slides          | `0`     | `0`                 |
| `canNext`, `canPrevious` | available moves         | `false`                   | `false` | `false`             |
| `phase`                  | `idle` or `moving`      | `idle`                    | `idle`  | `idle`              |
| `diagnostics`            | none                    | why it is invalid         | none    | why it is invalid   |

- `leaving` (the outgoing slide) and `direction` (`next` or `previous`) are set
  while `phase` is `moving`, and `null` while it is `idle`.
- `canNext` and `canPrevious` combine the ends of the list, `loop` and the
  `canNext`/`canPrevious` options.
- Slides never replaces an unknown `current`.
- The package exports each state: `SlideDeckIdleState` and
  `SlideDeckMovingState` (together `SlideDeckValidState`),
  `SlideDeckInvalidCurrentState`, `SlideDeckEmptyState` and
  `SlideDeckInvalidSlidesState`.

Without a `current` option, the first slide is shown.

#### States

Every state Slides reports is one of these, and only these moves connect them
(S037). Each state is its `validity`, with `phase` where it can vary.

```mermaid
stateDiagram-v2
    state "valid, idle" as Idle
    state "valid, moving" as Moving
    state "invalid-current" as InvalidCurrent
    state "empty" as Empty
    state "invalid-slides" as InvalidSlides

    [*] --> Idle: declared slides, known current
    [*] --> InvalidCurrent: unknown current
    [*] --> Empty: no slides
    [*] --> InvalidSlides: bad declarations

    Idle --> Moving: next(), previous(), go(), show()
    Moving --> Moving: another move
    Moving --> Idle: settle()
    InvalidCurrent --> Idle: go() or show() to a declared slide
```

- `configure()` moves from any state to any idle state, settling a running
  transition.
- `dispose()` is final and possible from any state; reads keep the last state.
- Only `valid` has a `moving` phase: `leaving` and `direction` are set exactly
  while moving.

### Moving

- `next` and `previous` move by one. With `loop`, they wrap from the last
  slide to the first and back (S010), keeping the direction of travel.
- `go(id)` moves to any declared slide. Its direction is `next` when the
  target comes later and `previous` when it comes earlier.
- A move to the current slide, or one that is unavailable, does nothing.
- A move made while a transition runs settles that transition at once, then
  starts the new one. Requests are never queued or dropped.

## Transitions

- Built-in transitions are `none`, `fade` and `slide`. Any other name works
  with the host's own CSS (S021).
- During a move, both slides are mounted (S007). The outgoing slide has
  `data-slides-phase="leaving"`, the incoming one has
  `data-slides-phase="entering"`, and the root has `data-direction`. The slides
  overlap; they are not shown one after the other.
- The core's browser helper reads each slide's computed transition and
  animation durations and settles on `transitionend` or `animationend`, with a
  timeout of the longest duration plus 50 ms. A zero duration settles on the
  next frame.
- Reduced-motion preferences are handled in `style.css`: `slide` falls back to
  `fade`, and `fade` to `none`.
- In a right-to-left page, `slide` mirrors: the next slide enters from the
  left (S036). The adapter reads the direction at each move
  and sets `data-slides-reading="rtl"` on the root, which `style.css` uses (S041).
- No JavaScript animation hooks in the first version.

## Input

- Left, Right, Home and End move while focus is inside the root (S009),
  including on buttons inside a slide. Keys are ignored while focus is in any
  input (text fields, sliders, radios and the rest), a text area, a select or
  editable content, so their own arrow keys keep working (S028, S035).
- Moves follow the reading direction, read from the root's computed
  `direction` (S036). Left to right, Right is next and Left is previous; right
  to left, Left is next and Right is previous. Home and End always go to the
  first and last slide.
- A horizontal pointer swipe of at least 48 px, when it is more horizontal
  than vertical, requests `next` or `previous`: a swipe against the reading
  direction (leftward, or rightward in right to left) is next. Swipes that start on a form
  control are ignored. Swiping is on by default and is turned off with
  `:swipe="false"`.
- No scroll-wheel navigation, and no autoplay yet (S010, S042).
- Only the nearest deck answers a key or swipe, so a deck inside a slide moves on
  its own, and a key that something in the slide has already handled
  (`preventDefault`) is left alone (S040).
- Input produces requests, so it follows the same controlled and uncontrolled
  rules as the controls.

## Accessibility

Slides follows the WAI-ARIA carousel pattern (S011):

- The root is a `region` with `aria-roledescription="carousel"` and the
  host's `label`.
- Each mounted slide is a `group` with `aria-roledescription="slide"` and an
  `aria-label` of "n of m". The slide's own `label` is used for
  announcements.
- The controls are real buttons with `aria-controls` pointing at the
  viewport. They are disabled when a move is unavailable.
- A visually hidden polite live region announces "Slide n of m: label" after a
  move the user made with the controls, keys or a swipe. Initial rendering and
  changes the host makes are not announced.
- Focus stays on the control used. If focus was inside the outgoing slide when
  it unmounts, it moves to the viewport without scrolling.
- Every word Slides writes or has read aloud can be replaced with `messages`:
  `carousel`, `slide`, `position(position, count)`,
  `announcement(slide, position, count)`, and the button labels `previous` and
  `next`. Any left out stay English (S039, S043).
- The core builds the attributes for the root, viewport and slides, so every
  framework package renders the same markup. They reach adapters through the
  controller's view; the builders themselves are internal (S046).

## Core controller

`createSlideDeckController` holds every rule a framework package would
otherwise repeat (G023, S044): who owns the current slide, moving in the
direction the user asked, announcing only the user's moves, rescuing focus,
reading the direction, keys and swipes, and settling after motion.

- **In:** the adapter passes all its props to `configure` at every change; the
  controller applies only what changed, the deck's options before `current`.
  `current` undefined means the deck owns it.
- **Out:** `onRequest(request, target)` for each move the user asks for, which
  the adapter turns into its framework's events.
- **The page:** `attach(root, viewport)` starts keys and swipes and returns a
  `detach`; attaching again works. The adapter calls `rendered()` after each
  update to the page. Whether to rescue focus and the reading direction are
  decided when a move starts, before rendering; focus moves and the wait for
  the transition starts in `rendered()`. With nothing attached, as on a
  server, the controller still works and touches no page.
- **The view:** one immutable object from `getView()`, with `subscribe`,
  replaced only when something visible changes: the state, the root and
  viewport IDs from the adapter's `id`, the root attributes, the slides on
  screen with their position, count, phase and attributes, the merged words,
  the position text and the announcement.
- **Exports:** the controller, `createSlideDeck` for state with no page,
  `defaultMessages` and the types (S046). The attribute builders, `slidePhase`,
  and the input, motion and announcement helpers are internal.

## Vue package

### `<SlideDeck>`

| Prop                       | Type                         | Notes                                                  |
| -------------------------- | ---------------------------- | ------------------------------------------------------ |
| `slides`                   | `Slide<Id>[]`                | Required. `Id` is inferred from the slides.            |
| `label`                    | `string`                     | Required, non-blank. Names the region.                 |
| `current`                  | `Id \| null`                 | Optional; supports `v-model:current`.                  |
| `transition`               | `string`                     | `none`, `fade` (default) or `slide`, or a custom name. |
| `loop`                     | `boolean`                    | Default `false`.                                       |
| `can-next`, `can-previous` | `boolean`                    | Default `true`. Further limit movement.                |
| `swipe`                    | `boolean`                    | Default `true`.                                        |
| `messages`                 | `Partial<SlideDeckMessages>` | Optional. Replaces the English words Slides uses.      |

**Events:** `next`, `previous` and `go` (with the slide ID), emitted for every
request, plus `update:current` with the requested slide's ID.

**Control (S006):**

- _Unbound_ (no `current` prop): Slides applies every request itself.
- _Bound_: Slides applies nothing. It emits the request and `update:current`;
  with `v-model:current` the parent's value updates and Slides follows it. A
  host that drives Slides one way, as Flow does, listens to `next`,
  `previous` and `go`, and passes the new `current` back.

**Slots:**

- `#slide="{ slide, position, count, phase }"` renders every slide.
- A named slot whose name is a slide's ID replaces `#slide` for that slide
  (S005). TypeScript knows these slots, so a misspelt one fails.
- `#empty="{ validity, diagnostics }"` renders when there is nothing valid to
  show.
- The default slot renders after the viewport, inside the root, which is
  where `<SlideControls>` goes.

### `<SlideControls>`

Placed inside `<SlideDeck>`. It renders the previous and next buttons and an
"n of m" status, using the deck's `messages.previous` and `messages.next`,
"Previous slide" and "Next slide" by default. It takes no props. The status uses `messages.position` and has
`dir="auto"`, so it keeps its order in a page that reads the other way. It sends requests through the surrounding
`<SlideDeck>`, so it follows the same control rules.

## Server rendering

The current slide renders on the server, with stable IDs from Vue's `useId`,
and hydrates without mismatches. Input, transition handling and focus rescue
attach only after mounting (S012).

## Styling

Slides is unstyled by default. `style.css` provides (S013):

- layout: slides share one grid cell, so a leaving and an entering slide
  overlap without absolute positioning
- the `fade` and `slide` transitions, with reduced-motion fallbacks
- default controls and the visually hidden live region

It is themed with `--slides-*` custom properties, such as `--slides-duration`
and `--slides-easing`. The hooks are the `slides`, `slides-viewport`,
`slides-slide`, `slides-controls` and `slides-status` classes, and the
`data-slides-*` attributes.

## Checks

The foundation's checks, a boundary test for the core, a packed-consumer check
covering both packages and `style.css`, a Node server-rendering and hydration
test, and Playwright in Chromium, a mobile profile, Firefox and WebKit (G019 in
[the repository's decisions](../decisions.md)).

## Status

Early development: minor versions may include breaking changes. Licence: MIT.
