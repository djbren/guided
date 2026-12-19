# @guided-ui/flow-vue

Conditional, step-by-step journeys in Vue. `useFlow` tracks which steps apply,
when the user may move forward, and when the journey is complete; your
application owns the screens and the data.

## Install

```sh
npm install @guided-ui/flow-vue
```

Requires Vue 3.5.2 or later.

## Example

```vue
<script setup lang="ts">
import { reactive } from "vue";
import { useFlow } from "@guided-ui/flow-vue";

const answers = reactive({ type: "" });
const { state, next, back } = useFlow({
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
});
</script>

<template>
  <label v-if="state.current === 'type'">
    Project type <input v-model="answers.type" />
  </label>
  <p v-else-if="state.current === 'details'">Tell us about the website.</p>
  <p v-else-if="state.current === 'review'">Review your answers.</p>
  <p v-else>All done.</p>

  <button type="button" :disabled="!state.canBack" @click="back()">Back</button>
  <button type="button" :disabled="!state.canNext" @click="next()">Next</button>
</template>
```

## Documentation

[Usage](../../docs/flow/README.md) · [Design](../../docs/flow/design.md)

Early development: minor versions may include breaking changes. Licence: MIT.
