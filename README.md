# Flow

**Flow — a framework-neutral engine for conditional,
step-by-step journeys, with a Vue adapter.**

Early development. No public release. Licence: not yet decided.

Flow coordinates a journey through ordered steps: which steps apply, when the
user may move forward, and when the journey is complete. Your application owns
the screens, content, data, validation rules and storage; Flow renders
nothing.

## What works today

Nothing yet. The package builds two empty entries and passes its checks. The
behaviour is specified in [docs/design.md](docs/design.md), the decisions
behind it are in [docs/decisions.md](docs/decisions.md), and the remaining work
is in [docs/tasks.md](docs/tasks.md).

## Entries

- `@brendenchu/flow`: the framework-neutral engine. It never imports Vue.
- `@brendenchu/flow/vue`: the Vue adapter. Vue 3.5 is an optional peer
  dependency, needed only for this entry.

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

## Origin

Scaffolded on 30 November 2026 from an internal TypeScript project foundation
(revision `b04a974`). No earlier Git history is carried.
