# Slides

**Slides — a Vue component for showing slides in
sequence, with transitions.**

Early development: minor versions may include breaking changes. Licence: MIT, see [LICENSE](../../LICENSE).

Works with Flow.

Slides shows one slide at a time, in order, and moves between slides with a
transition. A slide can be an image, a block of content or anything else a Vue
slot can render.

## What works today

The first version's components work: `<SlideDeck>` and `<SlideControls>`, the
`none`, `fade` and `slide` transitions, keys and swipes, the carousel
accessibility pattern and server rendering. `pnpm dev` serves the
[playground](../../examples/playground/README.md): an image gallery and written
cards, with settings that apply live. The behaviour is specified in
[design.md](design.md) and the decisions behind it are in
[decisions.md](decisions.md).

## Usage

```vue
<script setup lang="ts">
import { SlideDeck, SlideControls } from "@guided-ui/slides-vue";
import "@guided-ui/slides-vue/style.css";

const slides = [
  { id: "harbour", label: "Harbour at dawn" },
  { id: "meadow", label: "Meadow in summer" },
];
</script>

<template>
  <SlideDeck :slides="slides" label="Landscapes" transition="slide">
    <template #slide="{ slide }">
      <img :src="`/images/${slide.id}.jpg`" :alt="slide.label" />
    </template>
    <SlideControls />
  </SlideDeck>
</template>
```

- **Slides** are `{ id, label }` declarations. IDs are unique; `slide`,
  `empty` and `default` are reserved. The `label` names the slide in
  announcements.
- **Content** comes from the `#slide` slot, which receives `slide`,
  `position`, `count` and `phase`. A slot named after a slide's ID replaces
  `#slide` for that slide. `#empty` renders when there are no valid slides.
- **Slide IDs** are checked by TypeScript when the slides are written inline
  or kept in a variable declared `as const`: a misspelt `current`, `go`
  handler or ID slot fails to compile. Slides built at run time use `string`.
- **Controls** go in the default slot. `<SlideControls>` renders previous and
  next buttons and an "n of m" status; Left, Right, Home, End and swipes work
  too.
- **Transitions** are `fade` (the default), `slide` or `none`, or a name of
  your own styled with
  `[data-slides-transition="name"] > * > [data-slides-phase]`. Reduced-motion preferences are respected.
- **Words** Slides writes or has read aloud, such as "1 of 3", are English.
  Replace any of them, including the buttons' labels, with `:messages`:

  ```ts
  const messages = {
    carousel: "carrousel",
    slide: "diapositive",
    position: (position, count) => `${position} sur ${count}`,
    announcement: (slide, position, count) =>
      `Diapositive ${position} sur ${count} : ${slide.label}`,
    previous: "Diapositive précédente",
    next: "Diapositive suivante",
  };
  ```

- **Decks inside slides** move on their own: only the nearest deck answers a key
  or swipe.
- **Styling** is optional. `style.css` provides layout, transitions and
  default controls, themed with `--slides-*` custom properties. JavaScript never
  loads CSS.

### Who moves the slides

| You write                                           | Behaviour                                               |
| --------------------------------------------------- | ------------------------------------------------------- |
| No `current`                                        | Slides moves itself.                                    |
| `v-model:current="id"`                              | Slides asks, your value changes, Slides follows.        |
| `:current="id"` with `@next`, `@previous` and `@go` | Slides only asks; you decide whether and where to move. |

`can-next` and `can-previous` disable movement, and `loop` wraps from the last
slide to the first.

### Driven by a flow controller

A step engine such as Flow can own the position. Pass its current step as
`current`, forward Slides' requests, and let the engine decide:

```vue
<SlideDeck
  :slides="flow.steps.value"
  :current="flow.state.value.current"
  :can-next="flow.state.value.canNext"
  label="Application"
  @next="flow.next()"
  @previous="flow.back()"
  @go="flow.goTo"
>
  <template #slide="{ slide }"><StepForm :step="slide.id" /></template>
  <SlideControls />
</SlideDeck>
```

## Packages

- `@guided-ui/slides` (`packages/slides`): the framework-neutral core and its
  stylesheet. It imports no framework.
- `@guided-ui/slides-vue` (`packages/slides-vue`): the Vue components. It includes
  the core and re-exports the types its props, events and slots use; Vue 3.5.2
  or later is a peer dependency.

## Requirements

Node.js 26.15.0 and pnpm 12.29.0, pinned in `mise.toml`. Vue 3.5.2 or later is a peer
dependency.

## Run the checks

```sh
mise install
pnpm install --frozen-lockfile
pnpm check
```

`check` runs formatting, lint, type checks, unit tests, the build of both
packages and the playground, a packed consumer check and the browser tests in
Chromium, a mobile profile, Firefox and WebKit, which
`pnpm exec playwright install chromium firefox webkit` installs. It may create build output but never fixes source or updates
the lockfile. `format` and `lint:fix` write fixes. `audit` checks dependencies
over the network and is separate from `check`.

`pnpm dev` serves the playground.
