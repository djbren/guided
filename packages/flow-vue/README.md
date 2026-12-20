# @guided-ui/flow-vue

Conditional, step-by-step journeys in Vue. `useFlow` tracks which steps apply,
when the user may move forward, and when the journey is complete; your
application owns the screens and the data.

## Install

```sh
npm install @guided-ui/flow-vue
```

Requires Vue 3.5.2 or later. Supports Chrome and Edge 111, Firefox 114 and
Safari 16.4, or later. The types need TypeScript 5.4 or later.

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

[Usage](https://github.com/djbren/guided/blob/main/docs/flow/README.md) · [Design](https://github.com/djbren/guided/blob/main/docs/flow/design.md)

Early development: minor versions may include breaking changes. Licence: MIT.
