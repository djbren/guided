# Design

Flow's canonical product and behaviour specification. It was locked with the
owner on 30 November 2026; changes need an owner decision recorded in
[decisions.md](decisions.md).

## Boundary

- Flow coordinates a conditional, ordered journey of **steps** for developers
  building guided journeys, such as an application or intake process.
- The host owns screens, content, domain data, validation rules, persistence
  and what happens after completion. Flow renders nothing and stores no host
  data.
- Not a workflow or orchestration platform, and not a form UI kit.
- Vocabulary: **step** (Flow), **slide** (Slides), **page** (a screen the host
  renders).

## Steps and eligibility

- A journey is an ordered list of steps, each `{ id, eligible? }`. IDs are
  stable, non-empty and unique.
- `eligible` is synchronous and side-effect-free, reads host state through a
  closure, and must not depend on later steps. Omitted means always eligible.
- Eligibility is evaluated when moving forward and when restoring. Ineligible
  steps are skipped and do not block completion.
- A completed step that becomes ineligible keeps its completion: it stays in
  `completed` and in snapshots but is left out of `position`, `count` and the
  adapter's `steps`. If it becomes eligible again, it is still done (F022).
- If a predicate throws or returns a non-boolean, the action returns
  `eligibility-error` with the step ID; it is never treated as ineligible.
- Step IDs are typed (F032). `createFlow` and `useFlow` infer the union of the
  IDs from inline steps, or from a variable declared `as const`; steps built at
  run time give `string`. The IDs reach every type that carries one: `goTo`,
  `canGoTo`, the callbacks, `current`, `completed`, the outcomes' `stepId` and
  `snapshot()`. `goTo` and `canGoTo` take only the journey's IDs, matching the
  run-time rule that an unknown ID throws a `TypeError`. `restore` takes
  `unknown`, because a snapshot comes back from storage and is checked.

## Moving

- **`next()`** — evaluates eligibility. If the current step is no longer
  eligible, it is skipped without validation or saving. Otherwise runs
  `validate(stepId)`, then `save(stepId)`, then advances to the next eligible
  step. On the last eligible step it completes the journey. In an `empty`
  journey, once a step becomes eligible, it moves to the first eligible step
  that is not complete, without validation or saving, because no step is being
  left (F021). Completions after that step are cleared; if every eligible step
  is complete, the journey completes (F027). If no step applies once the step
  is saved, the journey becomes `empty` and returns `no-applicable-steps`; the
  saved step keeps its completion (F028).
- **`back()`** — moves to the previous eligible step. No validation or saving.
- **`goTo(id)`** — moves to an earlier eligible step only. No validation or
  saving.
- Moving back by either action clears completion for every later step; host
  data is untouched. Later steps validate and save again when revisited.
- Moving back from `complete` reopens the last step.
- `back()` and `goTo()` are synchronous and return their outcome directly;
  only `next()` returns a promise (F019).
- One transition at a time. Calls during validation or saving return
  `in-progress`, except `cancel()`. No automatic retries and no time limit.
- **`cancel()`** — ends the running transition at once and stays on the current
  step, whether it was validating or saving. `next()` resolves to `cancelled`
  without waiting for the callback, whose late result is ignored. With nothing
  running it returns `unavailable` (F031).

## Callbacks

- `validate(stepId)` returns (or resolves to) `{ valid: true }` or
  `{ valid: false, issues }`; `issues` is whatever the host wants to show.
- `save(stepId)` persists the host's data for the step being left.
- Both also receive `{ signal }`, one `AbortSignal` per call of `next()`. It
  aborts when the host calls `cancel()`, or `dispose()` while a callback runs.
  Cancelling cannot undo work the callback has already done, so a cancelled save
  may still have been stored.
- A callback that throws or rejects produces `validation-error` or
  `save-error` with the original error. Either way the journey stays on the
  current step.

## Outcomes

Outcomes are values. Only programming mistakes throw (for example a malformed
step list or duplicate IDs).

| Action               | Outcomes                                                                                                                                                                                                                   |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `next()`             | `advanced`, `completed`, `blocked` (`issues`), `validation-error` (`error`), `save-error` (`error`), `eligibility-error` (`stepId`, `error`), `in-progress`, `no-applicable-steps`, `cancelled`, `unavailable`, `disposed` |
| `cancel()`           | `cancelled`, `unavailable`, `in-progress` (inside a listener), `disposed`                                                                                                                                                  |
| `back()`, `goTo(id)` | `moved`, `unavailable`, `in-progress`, `disposed`                                                                                                                                                                          |
| `restore(snapshot)`  | `restored`, `incompatible` (`reason`), `eligibility-error`, `in-progress`, `disposed`                                                                                                                                      |

## State

The state is an immutable object, replaced only when something visible changes.
`FlowState` is a union on `status` (F030), so checking `status` narrows the
fields that are fixed in that status:

| Field       | `active`                                                | `complete`                 | `empty`            |
| ----------- | ------------------------------------------------------- | -------------------------- | ------------------ |
| `pending`   | `validating`, `saving` or `null`                        | `null`                     | `null`             |
| `current`   | the current step ID                                     | `null`                     | `null`             |
| `completed` | completed step IDs                                      | completed step IDs         | completed step IDs |
| `position`  | one-based, over eligible steps                          | `0`                        | `0`                |
| `count`     | eligible steps                                          | eligible steps, at least 1 | `0`                |
| `canNext`   | nothing pending, not disposed                           | `false`                    | `false`            |
| `canBack`   | an earlier eligible step, nothing pending, not disposed | `true` until disposed      | `false`            |
| `disposed`  | whether `dispose()` was called                          | the same                   | the same           |

`canNext` means a step is current and nothing is pending or disposed, so a Next
button is enabled only when it can act on that step. An `empty` journey resumes
when the host calls `next()` after the answers change (F021, F027), not from a
button. The package exports each state as `FlowActiveState`,
`FlowCompleteState` and `FlowEmptyState`.

`subscribe(listener)` notifies synchronously after each change and returns an
unsubscribe function. `dispose()` is idempotent; reads stay safe afterwards.

### States

Every state Flow reports is one of these, and only these moves connect them
(F029). Each state is its `status`, with `pending` where it is set.

```mermaid
stateDiagram-v2
    state "active" as Active
    state "active, validating" as Validating
    state "active, saving" as Saving
    state "complete" as Complete
    state "empty" as Empty

    [*] --> Active: a step applies
    [*] --> Empty: no step applies

    Active --> Active: next() skips, or advances without callbacks, back(), goTo()
    Active --> Validating: next()
    Active --> Saving: next() without validate
    Active --> Complete: next() skips or leaves the last step without callbacks
    Active --> Empty: next() when nothing applies

    Validating --> Active: cancel(), blocked or error, or advanced without save
    Validating --> Saving: valid
    Validating --> Complete: valid on the last step, without save
    Validating --> Empty: valid, without save, and nothing applies

    Saving --> Active: cancel(), advanced, save-error or eligibility-error
    Saving --> Complete: saved on the last step
    Saving --> Empty: saved, and nothing applies

    Complete --> Active: back(), goTo()
    Empty --> Empty: next() while nothing applies
    Empty --> Active: next() once a step applies
    Empty --> Complete: next() when every applying step is complete
```

- `restore()` moves from any state without `pending` to `active`, `complete`
  or `empty`.
- `dispose()` is final and possible from any state. The state keeps its
  `status` and sets `disposed`; nothing is notified afterwards.
- `validating` and `saving` occur only while `active`, and `complete` always
  has at least one eligible step.

## Snapshot and restore

- `snapshot()` returns `{ schema: 1, flow, revision, current, completed }`.
  It holds Flow progress only: no host data and no eligibility results.
- `id` and `revision` are required options. The host changes `revision`
  whenever it changes the step definitions.
- `restore(snapshot)` returns `incompatible` with a reason when the schema,
  journey ID or revision differ, or when any step ID is unknown. It never resets,
  remaps or reports success silently. Eligibility is recomputed from current
  host state.
- It resumes at the saved step only when every earlier eligible step is
  complete; otherwise at the first incomplete eligible step. Completions at or
  after the resume point are cleared (F020).

## Vue adapter

`useFlow({ id, revision, steps, validate, save })`, where each step is
`{ id, label, eligible? }`. Returns a read-only `state` ref; `steps`, the
eligible steps each marked `done`, `current` or `upcoming`; the actions
`next`, `cancel`, `back`, `goTo` and the query `canGoTo`; and `snapshot` and `restore`.
It is disposed with its Vue effect scope.

## Packages and status

- Two packages in one repository (F017): the engine `@guided-ui/flow`
  (`createFlow` and the types), which imports nothing, and the Vue adapter
  `@guided-ui/flow-vue` (`useFlow`), which depends on the same engine
  version and re-exports its types. No CSS.
- Vue is the only framework in the first version. React and Svelte adapters
  are planned as further packages, built when needed (F018).
- Both packages publish to npm with public access (G016).
- Early development: minor versions may include breaking changes. Licence: MIT.
