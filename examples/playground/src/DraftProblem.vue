<script setup lang="ts">
import type { Journey } from "./journey";

defineProps<{ journey: Journey }>();
</script>

<template>
  <div class="card">
    <h2>This draft cannot be used</h2>
    <p role="alert">{{ journey.draftProblem.value }}</p>
    <button type="button" class="primary" @click="journey.startOver()">
      Start over
    </button>
  </div>
</template>
