<script setup lang="ts">
import { inject } from "vue";
import { slideDeckContext } from "./context.js";

withDefaults(
  defineProps<{
    previousLabel?: string;
    nextLabel?: string;
  }>(),
  { previousLabel: "Previous slide", nextLabel: "Next slide" },
);
const context = inject(slideDeckContext, null);
if (!context)
  throw new Error("<SlideControls> must be placed inside <SlideDeck>.");
const { state, viewportId, positionText, request } = context;
</script>

<template>
  <div class="slides-controls">
    <button
      type="button"
      class="slides-previous"
      :aria-controls="viewportId"
      :disabled="!state.canPrevious"
      @click="request({ type: 'previous' })"
    >
      {{ previousLabel }}
    </button>
    <!-- "1 of 3" keeps its order in a right-to-left page. -->
    <span class="slides-position" dir="auto">{{ positionText }}</span>
    <button
      type="button"
      class="slides-next"
      :aria-controls="viewportId"
      :disabled="!state.canNext"
      @click="request({ type: 'next' })"
    >
      {{ nextLabel }}
    </button>
  </div>
</template>
