# Tasks: first version

The work for Flow's first version, in a workable order. Build each task
test-first against [design.md](design.md). Tick a task only when its checks
pass.

- [x] Types: steps, state, snapshot and the outcome unions for `next`,
      `back`/`goTo` and `restore`.
- [x] Engine construction: validate the step list (stable, non-empty, unique
      IDs), require `id` and `revision`, evaluate eligibility, and start
      `active` or `empty`.
- [x] State publishing: immutable state replaced only on visible change,
      synchronous `subscribe`, and mutations during notification returning
      `in-progress`. Port the prototype's tests for these behaviours.
- [x] `next()`: eligibility check and forward skip of an ineligible current
      step, `validate` then `save`, `advanced`, `completed` on the last
      eligible step, and `blocked`, `validation-error`, `save-error`,
      `eligibility-error` and `no-applicable-steps`.
- [x] One transition at a time: `pending` phases and `in-progress` for calls
      made while validating or saving; no retries.
- [x] `back()` and backward-only `goTo()`: no callbacks, clearing later
      completions, and reopening from `complete`.
- [x] `snapshot()` and `restore()`: schema, journey ID and revision checks,
      unknown step IDs, `incompatible` reasons and recomputed eligibility.
- [x] `dispose()`: idempotent, safe reads, `disposed` outcomes, and callbacks
      that settle without committing.
- [x] Vue adapter `useFlow`: labelled steps, reactive eligibility for display
      only, the `steps` list with `done`/`current`/`upcoming`, and disposal with
      the effect scope.
- [x] Packed-consumer check covering both entries with real exports, and a
      consumer that uses only the root entry without Vue installed.
- [x] Split into npm workspaces: the engine and the Vue adapter as separate
      packages, with the boundary and packed-consumer checks covering both
      (F017).
- [x] Move the project brief builder and equipment setup guide from the frozen
      reference, rewritten against the new API with new storage keys, and
      cover them with browser tests (F006, F007, F019–F022).
- [x] README usage, including how Flow drives Slides through props and events.

## Later

Not part of the first version; built when the owner decides a project needs
them (F018).

- [ ] React adapter package: `useFlow` on `useSyncExternalStore`.
- [ ] Svelte adapter package: a readable store over the engine.
