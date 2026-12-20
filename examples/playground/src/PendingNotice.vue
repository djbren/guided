<script setup lang="ts">
defineProps<{ pending: "validating" | "saving" | null }>();
const emit = defineEmits<{ stop: [] }>();
</script>

<template>
  <span class="pending">
    <span role="status">{{
      pending === "saving"
        ? "Saving…"
        : pending === "validating"
          ? "Checking…"
          : ""
    }}</span>
    <button v-if="pending" type="button" @click="emit('stop')">Stop</button>
  </span>
</template>
