# Decisions

Numbered decisions for Flow. Entries are not renumbered; a later entry that
changes an earlier one says so, and the earlier entry is marked superseded.

F001–F014 were settled with the owner on 30 November 2026, when the combined
prototype was split into
Slides and this engine. F017–F022 followed the same day. The full
specification is in [design.md](design.md).

| ID | Decision |
| --- | --- |
| F001 | **Wording refined by F009 ("step", not "page").** Flow is its own product: conditional, step-by-step page navigation (eligibility, validation before moving forward, saving). It is the companion to Slides, which shows slides; Flow does no presentation. |
| F002 | **Superseded by F017.** A framework-neutral engine (`createFlow`) is the root entry, and a Vue adapter (`useFlow`) is a `/vue` entry. Two entries; no CSS. |
| F003 | **Superseded by F010.** The engine and adapter carry over from the frozen repository with their tests, copied into a fresh repository with a note of their origin, not with their history. Package decisions P009–P029 become Flow's first decision entries, summarised. |
| F004 | `useConditionalFlow` does not carry over. API names stay descriptive (`createFlow`, `useFlow`) whatever the product is called. |
| F005 | Flow and Slides do not depend on each other. They connect through Slides' props and events; both READMEs show the binding as an example. There is no adapter package. |
| F006 | **Refined by F010: the demos are rewritten against the locked API.** The project brief builder and equipment setup guide move to Flow and use `useFlow`. A combined Flow and Slides demo waits until both exist. |
| F007 | The demos use new draft storage keys under Flow's name. The `vue-conditional-flow:*` compatibility rule (B017) is dropped: no stored drafts exist outside development browsers. |
| F008 | The repository starts from `templates/typescript-project-foundation`, with no wsup starter files, and uses a light process: README, numbered decisions, a short task list and the package's own checks. |
| F009 | The unit is a **step**. "Slide" is Slides' word; "page" means only a screen the host renders. API names use step (`steps`, `stepId`, `FlowStep`). |
| F010 | The engine is rewritten from the locked design, using the frozen prototype as reference. Tests for kept behaviours (immutable state, synchronous subscriptions, idempotent disposal, the one-transition guard, async callbacks) are ported; new rules get new tests. |
| F011 | Journey rules: per-step synchronous eligibility predicates evaluated when moving forward and restoring; `next()` validates, saves the host's step data and advances, completing on the last eligible step; `back()` and backward-only `goTo()` skip validation and saving and clear later completions; an ineligible current step is skipped forward; one transition at a time; no retries. |
| F012 | Outcomes are values (`advanced`, `completed`, `blocked`, `validation-error`, `save-error`, `eligibility-error`, `in-progress`, `no-applicable-steps`, `unavailable`, `disposed`; `moved`; `restored`, `incompatible`). State carries `status`, `pending`, `current`, `completed`, `position`, `count`, `canNext`, `canBack` and `disposed`. |
| F013 | Snapshots are `{ schema, flow, revision, current, completed }`; `id` and `revision` are required options; restore returns `incompatible` rather than repairing mismatched or unknown progress. |
| F014 | The Vue adapter is `useFlow({ id, revision, steps, validate, save })` with `{ id, label, eligible? }` steps. Predicates re-evaluate reactively for display only; the current step changes only on a move or restore. |
| F015 | Removed from the prototype: `invalidateFrom`, `setEligiblePages`, `finish()`, `visited`, the validation redirect and the `stale` outcome. |
| F016 | `createFlow` rethrows an error from an eligibility predicate, and throws a `TypeError` for a non-boolean result, because construction has no outcome to return it in. After construction, the same failures are `eligibility-error` outcomes. Clarifies the design; set during the first engine slice. |
| F017 | Flow is a monorepo of npm workspaces with one package per layer: the engine `@brendenchu/flow` in `packages/flow` and the Vue adapter `@brendenchu/flow-vue` in `packages/flow-vue`. The adapter depends on exactly the same engine version, re-exports the engine's types so Vue users install one package, and has Vue as an ordinary peer. Versions move in lockstep. Tooling is npm workspaces only, with one root `npm run check`; no Turborepo, Nx or Changesets until a release needs them. Supersedes F002. |
| F018 | Vue is the first and, for the first version, only framework. React (`useFlow` on `useSyncExternalStore`) and Svelte (a readable store) adapters are planned as further packages, built when the owner decides a real project needs them, not before. Slides follows the same model. |
| F019 | `back()` and `goTo()` are synchronous and return their outcome directly, because they call no host callbacks. Only `next()` returns a promise. |
| F020 | `restore()` resumes at the saved step only when every earlier eligible step is complete; otherwise it resumes at the first incomplete eligible step, such as one that became eligible after the snapshot. Completions at or after the resume point are cleared. |
| F021 | In an `empty` journey, once a step becomes eligible, `next()` moves to the first eligible step and returns `advanced` without calling `validate` or `save`, because no step is being left. |
| F022 | A completed step that becomes ineligible keeps its completion: it stays in `state.completed` and in snapshots, but is left out of `count`, `position` and the Vue adapter's `steps`. If it becomes eligible again, it is still done. |
| F023 | The demos live in a private third workspace, `examples` (`flow-examples`), which depends on `@brendenchu/flow-vue` like a consumer's project and holds Vite. In development it reads both packages' source; the packed-consumer check covers the published packages. Refines F006. |
| F024 | The demos render their own plain step screens. The frozen reference's presentation layer became Slides, which does not exist yet; showing Slides driven by Flow waits for the combined demo (F006). |
| F025 | The demos keep their content, answer models and illustrations, rewritten against `useFlow`; draft migration is dropped (F007). A small draft helper saves answers and Flow's snapshot after every change under `flow-demo:brief:v1` and `flow-demo:equipment:v1`, and reports an unusable draft with its reason and a "Start over" button instead of resetting it. Cross-tab conflict handling is dropped. Flow's `save` callback is a pretend server save with demo controls for its delay and failure. |
| F026 | Playwright drives both demos in Chromium and a mobile profile. `npm run check` adds Vue linting, `vue-tsc` type checks, the demo build and the browser tests. Tool versions follow the frozen reference's pins, which were proven with Vue 3.5.46 and TypeScript 6.0.3. |
