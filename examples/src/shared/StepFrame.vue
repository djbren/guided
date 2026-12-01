<script setup lang="ts">
import { ref } from "vue";
defineProps<{ busy: boolean; stepId: string }>();
const stage = ref<HTMLElement>();
function focusHeading() {
  stage.value?.querySelector<HTMLElement>("h2")?.focus();
  stage.value?.scrollIntoView({ block: "nearest" });
}
function focusInvalid() {
  stage.value
    ?.querySelector<HTMLElement>(
      '[aria-invalid="true"] input, [aria-invalid="true"] textarea, input[aria-invalid="true"], textarea[aria-invalid="true"]',
    )
    ?.focus();
}
defineExpose({ focusHeading, focusInvalid });
</script>
<template>
  <section class="panel step-frame" :aria-busy="busy">
    <div class="step-progress"><slot name="progress" /></div>
    <div ref="stage" class="step-stage">
      <div :key="stepId" class="step-screen" :data-step="stepId">
        <slot />
      </div>
    </div>
    <div class="step-controls">
      <div><slot name="back" /></div>
      <div class="step-primary"><slot name="controls" /></div>
    </div>
    <div class="step-feedback"><slot name="feedback" /></div>
  </section>
</template>
