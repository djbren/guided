# Slides

**Slides — a Vue component for showing slides in
sequence, with transitions.**

Early development. No public release. Licence: MIT, see [LICENSE](../../LICENSE).

Works with Flow.

Slides shows one slide at a time, in order, and moves between slides with a
transition. A slide can be an image, a block of content or anything else a Vue
slot can render.

## What works today

The first version's components work: `<SlideDeck>` and `<SlideControls>`, the
`none`, `fade` and `slide` transitions, keys and swipes, the carousel
accessibility pattern and server rendering. `pnpm dev:slides` serves two demos: an
image gallery and a content deck. The behaviour is specified in
[design.md](design.md) and the decisions behind it are in
[decisions.md](decisions.md).

## Usage

Slides is not published yet; these examples show the intended use.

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
- **Controls** go in the default slot. `<SlideControls>` renders previous and
  next buttons and an "n of m" status; Left, Right, Home, End and swipes work
  too.
- **Transitions** are `fade` (the default), `slide` or `none`, or a name of
  your own styled with `[data-slides-transition="name"]` and
  `[data-slides-phase]`. Reduced-motion preferences are respected.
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
  @go="(id) => flow.goTo(id)"
>
  <template #slide="{ slide }"><StepForm :step="slide.id" /></template>
  <SlideControls />
</SlideDeck>
```

## Packages

- `@guided-ui/slides` (`packages/slides`): the framework-neutral core and its
  stylesheet. It imports no framework.
- `@guided-ui/slides-vue` (`packages/slides-vue`): the Vue components. It includes
  the core and re-exports its types; Vue 3.5.2 or later is a peer dependency.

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
packages and the demos, a packed consumer check and the browser tests in
Chromium and a mobile profile. It may create build output but never fixes source or updates
the lockfile. `format` and `lint:fix` write fixes. `audit` checks dependencies
over the network and is separate from `check`.

`pnpm dev:slides` serves the demos.

## Origin

Scaffolded on 30 November 2026 from an internal TypeScript project foundation
(revision `b04a974`) with its Vue profile. No earlier Git history is carried.
