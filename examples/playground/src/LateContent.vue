<script setup lang="ts">
/** Content that arrives after the slide is already shown. */
import { onBeforeUnmount, onMounted, ref } from "vue";
import { settings } from "./settings";

const ready = ref(settings.contentDelay === 0);
let timer: ReturnType<typeof setTimeout> | undefined;
onMounted(() => {
  if (!ready.value)
    timer = setTimeout(() => {
      ready.value = true;
    }, settings.contentDelay);
});
onBeforeUnmount(() => {
  clearTimeout(timer);
});
</script>

<template>
  <div class="late" :aria-busy="!ready">
    <slot v-if="ready" />
    <p v-else class="hint">Loading…</p>
  </div>
</template>
