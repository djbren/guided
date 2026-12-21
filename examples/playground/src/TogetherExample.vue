<script setup lang="ts">
import { SlideControls, SlideDeck } from "@guided-ui/slides-vue";
import DraftProblem from "./DraftProblem.vue";
import PendingNotice from "./PendingNotice.vue";
import StepScreen from "./StepScreen.vue";
import { useJourney } from "./journey";
import { controlLabels, deckStyle, settings } from "./settings";
import { messages } from "./words";

const journey = useJourney();
const { state, steps, answers, draftProblem } = journey;
</script>

<template>
  <DraftProblem v-if="draftProblem" :journey="journey" />
  <SlideDeck
    v-else
    :slides="steps"
    :current="state.current"
    :can-next="state.canNext"
    :can-previous="state.canBack"
    label="Sign-up"
    :transition="settings.transition"
    :swipe="settings.swipe"
    :messages="{ ...messages(settings.language), ...controlLabels() }"
    :style="deckStyle()"
    @next="journey.next()"
    @previous="journey.back()"
    @go="journey.goTo"
  >
    <template #slide="{ slide }">
      <div class="card">
        <h2>{{ slide.label }}</h2>
        <StepScreen :step="slide.id" :journey="journey" />
        <button
          v-if="slide.id === 'review'"
          type="button"
          class="primary"
          :disabled="!state.canNext"
          @click="journey.next()"
        >
          Send sign-up
        </button>
      </div>
    </template>
    <template #empty>
      <div class="card" role="status">
        <h2>You are signed up</h2>
        <p>Thanks{{ answers.name ? `, ${answers.name}` : "" }}.</p>
        <button type="button" @click="journey.startOver()">Start over</button>
      </div>
    </template>
    <SlideControls />
    <p class="saving">
      <PendingNotice :pending="state.pending" @stop="journey.cancel()" />
    </p>
  </SlideDeck>
</template>
