# Guided

Guided holds two independent products as pnpm workspaces:

- **Slides** shows slides in sequence, with transitions: the framework-neutral
  core in `packages/slides` and the Vue components in `packages/slides-vue`.
- **Flow** guides a conditional journey of steps: the engine in
  `packages/flow` and the Vue adapter in `packages/flow-vue`.

The demo is `examples/playground`, which shows both products with live settings
and serves the pages the browser tests in `e2e/` use. Run scripts from the root.

- Read the product's docs in `docs/slides/` or `docs/flow/` (usage, design,
  decisions) before changing its behaviour. The design and decisions
  are binding: a change that contradicts them records an owner decision and
  updates both in the same commit. Repository-wide decisions are in
  [docs/decisions.md](docs/decisions.md).
- The owner tracks planned work and ideas outside this repository. Keep no task
  lists in the repository.
- Keep the products independent. Neither imports the other; they connect
  through Slides' props and events. Each core imports nothing outside itself,
  and each Vue package reaches its core only by package name;
  `tests/*-boundary.test.ts` enforce this.
- Each product versions on its own; its core and Vue package move in lockstep.
- A change that users of a package would notice needs a changeset
  (`pnpm changeset`): `minor` for a new feature or a breaking change, whose
  entry starts with "Breaking:", and `patch` for anything else. `major` is only
  for an owner decision that a product is stable. Other changes need none. Until
  0.1.0 is published, add no new ones: edit the first-release entry if the
  feature list changes.
- Vocabulary: **slide** is Slides' unit, **step** is Flow's, and **page** is a
  screen the host renders.
- Render no branding, logo or attribution in a consumer's interface.
- Build Flow test-first: write a failing test for a rule in the design before
  the code that satisfies it.
- Use the pinned runtime and local tools. TypeScript 6.0.3 is the supported
  compiler; validate compiler, lint and framework upgrades together.
- Fix correctness findings; justify narrow suppressions rather than weakening
  checks.
- Run `pnpm check` before reporting work as done, and say which checks ran.
  Keep formatting separate from behaviour changes. Preserve unrelated work.
- Canadian English in prose; keep code identifiers as they are.
- Commit as the repository's configured identity. Commit, push, publish, or
  add workflows or hooks only when explicitly asked.
