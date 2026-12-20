<script setup lang="ts">
import { nextTick, ref, watch } from "vue";
import DraftProblem from "./DraftProblem.vue";
import PendingNotice from "./PendingNotice.vue";
import StepScreen from "./StepScreen.vue";
import { useJourney } from "./journey";

const journey = useJourney();
const { state, steps, canGoTo, draftProblem } = journey;
const heading = ref<HTMLElement>();
const title = () =>
  steps.value.find((step) => step.status === "current")?.label ??
  "You are signed up";

// Flow renders nothing, so moving focus to the new step is the page's job.
watch(
  () => state.value.current,
  async () => {
    await nextTick();
    heading.value?.focus();
  },
);
</script>

<template>
  <DraftProblem v-if="draftProblem" :journey="journey" />
  <div v-else class="journey">
    <ol class="progress" aria-label="Steps">
      <li
        v-for="step in steps"
        :key="step.id"
        :class="step.status"
        :aria-current="step.status === 'current' ? 'step' : undefined"
      >
        <button
          type="button"
          :disabled="!canGoTo(step.id)"
          @click="journey.goTo(step.id)"
        >
          {{ step.label }}
        </button>
      </li>
    </ol>
    <form novalidate @submit.prevent="journey.next()">
      <h2 ref="heading" tabindex="-1">{{ title() }}</h2>
      <StepScreen
        v-if="state.current !== null"
        :key="state.current"
        :step="state.current"
        :journey="journey"
      />
      <p v-else>Your fictional sign-up is complete.</p>
      <div class="actions">
        <button
          type="button"
          :disabled="!state.canBack"
          @click="journey.back()"
        >
          Back
        </button>
        <button
          v-if="state.status === 'active'"
          type="submit"
          class="primary"
          :disabled="!state.canNext"
        >
          {{ state.current === "review" ? "Send sign-up" : "Next" }}
        </button>
        <button v-else type="button" @click="journey.startOver()">
          Start over
        </button>
        <PendingNotice :pending="state.pending" @stop="journey.cancel()" />
      </div>
    </form>
  </div>
</template>
