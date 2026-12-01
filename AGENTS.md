# Flow

Flow is a framework-neutral engine for conditional, step-by-step journeys,
with a Vue adapter. It is an independent repository; keep it self-contained.
It holds npm workspaces: the engine in `packages/flow`, the Vue adapter in
`packages/flow-vue` and the private demos in `examples`, with their browser tests
in `e2e`. Run scripts from the root.

- Read [docs/design.md](docs/design.md), [docs/decisions.md](docs/decisions.md)
  and [docs/tasks.md](docs/tasks.md) before changing behaviour. The design is
  binding: a change that contradicts it records an owner decision and updates
  the design in the same commit.
- Build test-first: write a failing test for a rule in the design before the
  code that satisfies it.
- The engine imports nothing outside itself, and the adapter reaches it only
  as `@brendenchu/flow`; `tests/boundary.test.ts` enforces both. Packages
  share one version and move in lockstep.
- Flow renders nothing and stores no host data. Its unit is a **step**; do not
  use "slide" (Slides' word) or "page" (a host screen) for it.
- Use the pinned runtime and local tools. TypeScript 6.0.3 is the supported
  compiler; validate compiler, lint and framework upgrades together.
- Fix correctness findings; justify narrow suppressions rather than weakening
  checks.
- Run `npm run check` before reporting work as done, and say which checks ran.
  Keep formatting separate from behaviour changes. Preserve unrelated work.
- Canadian English in prose; keep code identifiers as they are.
- While there is no remote, commit directly on `main`. Commit, push, publish,
  or add workflows or hooks only when explicitly asked.
