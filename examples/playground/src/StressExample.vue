<script setup lang="ts">
/** Deliberately hard on both products: see the settings for how hard. */
import { ref } from "vue";
import { useFlow } from "@guided-ui/flow-vue";
import { SlideControls, SlideDeck } from "@guided-ui/slides-vue";
import LateContent from "./LateContent.vue";
import PendingNotice from "./PendingNotice.vue";
import { cards, scenes } from "./content";
import { record } from "./events";
import { explain, limitedNext, pretendCheck, pretendSave } from "./pretend";
import { controlLabels, deckStyle, settings } from "./settings";
import { messages } from "./words";

const branches = ["Everything", "Odd steps", "Even steps"];
const branch = ref("Everything");
const problem = ref("");
const running = ref(false);
const moves = 25;

const numbers = Array.from({ length: settings.stressSteps }, (_, at) => at + 1);
const flow = useFlow({
  id: "stress",
  revision: "1",
  steps: [
    { id: "start", label: "Choose a branch" },
    ...numbers.map((number) => ({
      id: String(number),
      label: `Step ${String(number)}`,
      eligible: () =>
        branch.value === "Everything" ||
        (branch.value === "Odd steps") === (number % 2 === 1),
    })),
  ],
  validate: async (_stepId, { signal }) => {
    const issues = await pretendCheck(signal);
    return issues ? { valid: false, issues } : { valid: true };
  },
  save: (_stepId, { signal }) => pretendSave(signal),
});
const { state, steps } = flow;

async function next(): Promise<boolean> {
  problem.value = "";
  const outcome = await limitedNext(flow);
  problem.value = explain(outcome);
  record(`next() → ${outcome.status}`);
  return outcome.status === "advanced";
}
/** Moves as fast as Flow allows, without waiting for a transition. */
async function rush() {
  running.value = true;
  const began = performance.now();
  let made = 0;
  while (made < moves && (await next())) made += 1;
  running.value = false;
  const ms = Math.round(performance.now() - began);
  record(`${String(made)} moves in ${String(ms)} ms`);
}
function back() {
  problem.value = "";
  record(`back() → ${flow.back().status}`);
}
function goTo(id: string) {
  problem.value = "";
  record(`goTo("${id}") → ${flow.goTo(id).status}`);
}

type Kind = "dots" | "deck" | "text";
const kind = (id: string): Kind =>
  (["text", "dots", "deck"] as const)[Number(id) % 3] ?? "text";
const paragraphs = (id: string) =>
  Array.from({ length: (Number(id) % 4) + 1 }, (_, at) => at);
/** Enough shapes to make the browser work, placed the same way every time. */
const dots = Array.from({ length: 1500 }, (_, at) => ({
  x: (at * 73) % 320,
  y: (at * 41) % 180,
  r: 1 + (at % 5),
  fill: scenes[at % scenes.length]?.land,
}));
const inner = cards.slice(0, 3).map(({ id, label }) => ({ id, label }));
const side = scenes.map(({ id, label }) => ({ id, label }));
</script>

<template>
  <div class="stress">
    <SlideDeck
      :slides="steps"
      :current="state.current"
      :can-next="state.canNext"
      :can-previous="state.canBack"
      label="Stress journey"
      :transition="settings.transition"
      :swipe="settings.swipe"
      :messages="{ ...messages(settings.language), ...controlLabels() }"
      :style="deckStyle()"
      @next="next"
      @previous="back"
      @go="goTo"
    >
      <template #slide="{ slide }">
        <div class="card">
          <h2>{{ slide.label }}</h2>
          <fieldset v-if="slide.id === 'start'">
            <legend>Which steps apply?</legend>
            <label v-for="name in branches" :key="name" class="option">
              <input
                v-model="branch"
                type="radio"
                name="branch"
                :value="name"
              />
              {{ name }}
            </label>
          </fieldset>
          <LateContent v-else>
            <svg
              v-if="kind(slide.id) === 'dots'"
              viewBox="0 0 320 180"
              role="img"
              aria-label="1,500 dots"
            >
              <circle
                v-for="(dot, at) in dots"
                :key="at"
                :cx="dot.x"
                :cy="dot.y"
                :r="dot.r"
                :fill="dot.fill"
              />
            </svg>
            <SlideDeck
              v-else-if="kind(slide.id) === 'deck'"
              :slides="inner"
              label="Deck inside a slide"
              transition="slide"
              :messages="{
                ...messages(settings.language),
                previous: 'Previous inner slide',
                next: 'Next inner slide',
              }"
            >
              <template #slide="{ slide: card }">
                <p class="inner">{{ card.label }}</p>
              </template>
              <SlideControls />
            </SlideDeck>
            <template v-else>
              <p v-for="at in paragraphs(slide.id)" :key="at">
                {{ cards[at]?.text }} {{ cards[at + 1]?.text }}
              </p>
            </template>
          </LateContent>
        </div>
      </template>
      <template #empty>
        <div class="card" role="status">
          <h2>The end</h2>
          <button type="button" @click="back">Back</button>
        </div>
      </template>
      <SlideControls />
    </SlideDeck>
    <div class="actions">
      <button
        type="button"
        class="primary"
        :disabled="running || !state.canNext"
        @click="rush"
      >
        Make {{ moves }} moves
      </button>
      <PendingNotice :pending="state.pending" @stop="flow.cancel()" />
    </div>
    <p class="problem" role="alert">{{ problem }}</p>
    <SlideDeck
      :slides="side"
      label="A second deck"
      transition="slide"
      loop
      :messages="{
        ...messages(settings.language),
        previous: 'Previous scene',
        next: 'Next scene',
      }"
    >
      <template #slide="{ slide }">
        <p class="inner">{{ slide.label }}</p>
      </template>
      <SlideControls />
    </SlideDeck>
  </div>
</template>
