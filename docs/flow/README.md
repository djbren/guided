# Flow

**Flow — a framework-neutral engine for
conditional, step-by-step journeys, with a Vue adapter.**

Early development: minor versions may include breaking changes. Licence: MIT, see [LICENSE](../../LICENSE).

Works with Slides.

Flow coordinates a journey through ordered steps: which steps apply, when the
user may move forward, and when the journey is complete. Your application owns
the screens, content, data, validation rules and storage; Flow renders
nothing.

## What works today

The engine and the Vue adapter are implemented and tested, and the
playground uses them for a fictional sign-up. The
behaviour is specified in [design.md](design.md) and the decisions
behind it are in [decisions.md](decisions.md).

## Usage

### In Vue

```vue
<script setup lang="ts">
import { reactive } from "vue";
import { useFlow } from "@guided-ui/flow-vue";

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
`cancel`, `back` and `goTo`, the query `canGoTo`, and `snapshot` and `restore`. It is
disposed with its component.

### Without a framework

```ts
import { createFlow } from "@guided-ui/flow";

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
- Step IDs are checked by TypeScript: `goTo("emial")` fails to compile when
  the steps are written inline or kept in a variable declared `as const`. An
  ID from outside, such as the address, is a plain string: check it against your steps, which narrows it for `goTo` and
  `canGoTo` (both throw for an unknown ID):

  ```ts
  const isStep = (id: string): id is (typeof steps)[number]["id"] =>
    steps.some((step) => step.id === id);
  ```

  A journey's type names its IDs, such as `Flow<"name" | "email">`, so let
  TypeScript infer it. Code that works with any journey takes a type
  parameter: `function track<Id extends string>(flow: Flow<Id>)`.

- `cancel()` ends a transition that is validating or saving and stays on the
  step; `next()` then resolves to `cancelled`.

### Slow or stuck callbacks

Flow waits for `validate` and `save` as long as they take. Give the user a way
to stop, or set a time limit, so a save that never finishes cannot trap them:

```ts
const flow = useFlow({
  // …
  save: async (stepId, { signal }) => {
    await fetch(`/answers/${stepId}`, { method: "POST", body, signal });
  },
});

async function next() {
  const timer = setTimeout(flow.cancel, 10_000);
  const outcome = await flow.next();
  clearTimeout(timer);
  if (outcome.status === "cancelled") showTryAgain();
}
```

The server may have stored a save that was cancelled, so make saving the same
step twice safe.

### Showing progress

Flow has no progress component: `steps` holds what one needs. With `flow`
from the example above:

```vue
<script setup lang="ts">
import { computed } from "vue";

const { steps } = flow;
const done = computed(
  () => steps.value.filter((step) => step.status === "done").length,
);
</script>

<template>
  <p>{{ done }} of {{ steps.length }} steps complete</p>
  <progress :value="done" :max="steps.length" aria-label="Completed steps" />
  <ol>
    <li
      v-for="step in steps"
      :key="step.id"
      :aria-current="step.status === 'current' ? 'step' : undefined"
    >
      <button
        type="button"
        :disabled="!flow.canGoTo(step.id)"
        @click="flow.goTo(step.id)"
      >
        {{ step.label }}
      </button>
    </li>
  </ol>
</template>
```

`canGoTo` allows only earlier steps, so the list doubles as navigation back.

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
  @go="flow.goTo"
>
  <template #slide="{ slide }"><StepForm :step="slide.id" /></template>
</SlideDeck>
```

Slides' `go` event gives the deck's slide IDs, which are the journey's step
IDs, so it connects to `goTo` without a check. Neither package depends on the
other.

## Packages

- `@guided-ui/flow` (`packages/flow`): the framework-neutral engine. It
  has no dependencies and imports no framework.
- `@guided-ui/flow-vue` (`packages/flow-vue`): the Vue adapter. It includes the
  engine and re-exports its types; Vue 3.5.2 or later is a peer dependency.

## Demo

`pnpm dev` serves the [playground](../../examples/playground/README.md), where a
fictional sign-up uses Flow with its own screens and with Slides. Settings
change its steps, checks, saving and draft live. Drafts stay in the browser.

## Run the checks

```sh
mise install
pnpm install --frozen-lockfile
pnpm check
```

`check` runs formatting, lint, type checks, unit tests, the build of both
packages and the playground, a packed consumer check and the browser tests in
Chromium, a mobile profile, Firefox and WebKit, which
`pnpm exec playwright install chromium firefox webkit` installs. It may create build output but never fixes source or updates
the lockfile. `format` and `lint:fix` write fixes. `audit` checks dependencies
over the network and is separate from `check`.
