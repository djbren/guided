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
behaviour is specified in [docs/design.md](docs/design.md) and the decisions
behind it are in [docs/decisions.md](docs/decisions.md).

## Usage

Flow is not published yet; these examples show the intended use.

### In Vue

```vue
<script setup lang="ts">
import { reactive } from "vue";
import { useFlow } from "@brendenchu/flow-vue";

const answers = reactive({ type: "", details: "" });
const flow = useFlow({
  id: "intake",
  revision: "1",
  steps: [
    { id: "type", label: "Project type" },
    {
      id: "details",
      label: "Details",
      eligible: () => answers.type === "Website",
    },
    { id: "review", label: "Review" },
  ],
  validate: (stepId) =>
    stepId === "type" && !answers.type
      ? { valid: false, issues: { type: "Choose a type." } }
      : { valid: true },
  save: async (stepId) => {
    await saveAnswers(stepId, answers);
  },
});
</script>
```

`useFlow` returns a read-only `state` ref, a `steps` list for progress
displays (each step `done`, `current` or `upcoming`), the actions `next`,
`back` and `goTo`, the query `canGoTo`, and `snapshot` and `restore`. It is
disposed with its component.

### Without a framework

```ts
import { createFlow } from "@brendenchu/flow";

const flow = createFlow({ id: "intake", revision: "1", steps });
const unsubscribe = flow.subscribe(() => render(flow.getState()));
```

### Moving and outcomes

- `next()` checks eligibility, runs `validate`, then `save`, then moves to the
  next eligible step, completing the journey on the last one. It resolves to
  an outcome such as `advanced`, `completed`, `blocked` with your `issues`, or
  `save-error` with the error. Nothing throws for these.
- `back()` and `goTo(id)` move backwards without validating or saving, and
  clear completion for the steps after the destination. They return their
  outcome directly.
- One transition runs at a time; calls made meanwhile return `in-progress`.

### Saving progress

`snapshot()` returns `{ schema, flow, revision, current, completed }`, which
you store. `restore(snapshot)` returns `restored`, or `incompatible` with a
reason when the journey ID or `revision` differ; change `revision` whenever
you change the steps. Flow stores nothing itself.

### With Slides

Slides shows the slides; Flow guides the steps. Pass Flow's state to Slides
and forward Slides' requests:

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
</SlideDeck>
```

Neither package depends on the other.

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
