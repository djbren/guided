<script setup lang="ts">
defineProps<{ busy: boolean }>();
const latency = defineModel<number>("latency", { required: true });
const failNext = defineModel<boolean>("failNext", { required: true });
const emit = defineEmits<{ reset: [] }>();
</script>
<template>
  <footer class="demo-footer">
    <button type="button" :disabled="busy" @click="emit('reset')">
      Reset draft
    </button>
    <details>
      <summary>Demo controls</summary>
      <label
        >Save delay (milliseconds)<input
          v-model.number="latency"
          type="number"
          min="0"
          max="2000"
          :disabled="busy" /></label
      ><label
        ><input v-model="failNext" type="checkbox" :disabled="busy" /> Fail the
        next save</label
      >
      <p>Failures happen only when enabled here.</p>
    </details>
  </footer>
</template>
