# Slides

Slides is a Vue component library that shows slides in sequence, with
transitions. It is an independent repository; keep it self-contained.
It holds npm workspaces: the framework-neutral core in `packages/slides`, the
Vue components in `packages/slides-vue` and the demos in `examples` (S019, S020). Run
scripts from the root. The core imports nothing outside itself, and the Vue
package reaches it only as `@brendenchu/slides`; `tests/boundary.test.ts`
enforces both.

- Read the README, [docs/design.md](docs/design.md),
  [docs/decisions.md](docs/decisions.md) and [docs/tasks.md](docs/tasks.md)
  before changing behaviour. The design and decisions are binding: a change
  that contradicts them records an owner decision and updates both in the same
  commit.
- Slides has no flow logic: no validation, eligibility rules or saving. Those
  belong to its companion product; connect through props and events only.
- Render no branding, logo or attribution in a consumer's interface.
- Use the pinned runtime and local tools. TypeScript 6.0.3 is the supported
  compiler; validate compiler, lint and framework upgrades together.
- Fix correctness findings; justify narrow suppressions rather than weakening
  checks.
- Run `npm run check` before reporting work as done, and say which checks ran.
  Keep formatting separate from behaviour changes. Preserve unrelated work.
- Canadian English in prose; keep code identifiers as they are.
- While there is no remote, commit directly on `main`. Commit, push, publish,
  or add workflows or hooks only when explicitly asked.
