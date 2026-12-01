# Slides

**Slides — a Vue component for showing slides in
sequence, with transitions.**

Early development. No public release. Licence: not yet decided.

Works with Flow.

Slides shows one slide at a time, in order, and moves between slides with a
transition. A slide can be an image, a block of content or anything else a Vue
slot can render.

## What works today

Nothing yet. The two packages build, export nothing and pass their checks. The
first version's work is listed in [docs/tasks.md](docs/tasks.md), and the
decisions behind it are in [docs/decisions.md](docs/decisions.md).

## Packages

- `@brendenchu/slides` (`packages/slides`): the framework-neutral core and its
  stylesheet. It imports no framework.
- `@brendenchu/slides-vue` (`packages/slides-vue`): the Vue components. It includes
  the core and re-exports its types; Vue 3.5 is a peer dependency.

React and Svelte packages are planned, not built.

## Requirements

Node.js 26.13.1 and npm 11.20.0, pinned in `mise.toml`. Vue 3.5 is a peer
dependency.

## Run the checks

```sh
mise install
npm ci
npm run check
```

`check` runs formatting, lint, type checks, unit tests, the build and a packed
consumer check. It may create build output but never fixes source or updates
the lockfile. `format` and `lint:fix` write fixes. `audit` checks dependencies
over the network and is separate from `check`.

`npm run dev` serves the demo page.

## Origin

Scaffolded on 30 November 2026 from an internal TypeScript project foundation
(revision `b04a974`) with its Vue profile. No earlier Git history is carried.
