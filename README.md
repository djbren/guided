# Flow

**Flow — a framework-neutral engine for conditional,
step-by-step journeys, with a Vue adapter.**

Early development. No public release. Licence: not yet decided.

Works with Slides.

Flow coordinates a journey through ordered steps: which steps apply, when the
user may move forward, and when the journey is complete. Your application owns
the screens, content, data, validation rules and storage; Flow renders
nothing.

## What works today

The engine and the Vue adapter are implemented and tested, and two fictional
demos use them: a project brief builder and an equipment setup guide. The
usage guide is still to come. The
behaviour is specified in [docs/design.md](docs/design.md), the decisions
behind it are in [docs/decisions.md](docs/decisions.md), and the remaining work
is in [docs/tasks.md](docs/tasks.md).

## Packages

- `@brendenchu/flow` (`packages/flow`): the framework-neutral engine. It
  has no dependencies and imports no framework.
- `@brendenchu/flow-vue` (`packages/flow-vue`): the Vue adapter. It includes the
  engine and re-exports its types; Vue 3.5 is a peer dependency.

React and Svelte adapters are planned, not built.

## Demos

`npm run dev` serves both demos: the brief builder at `/` and the equipment
guide at `/equipment.html`. They live in the private `examples` workspace and
save drafts only in the browser.

## Run the checks

```sh
mise install
npm ci
npm run check
```

`check` runs formatting, lint, type checks, unit tests, the build of both
packages and the demos, a packed consumer check and the browser tests in
Chromium and a mobile profile. It may create build output but never fixes source or updates
the lockfile. `format` and `lint:fix` write fixes. `audit` checks dependencies
over the network and is separate from `check`.

## Origin

Scaffolded on 30 November 2026 from an internal TypeScript project foundation
(revision `b04a974`). No earlier Git history is carried.
