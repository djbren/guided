<script setup lang="ts">
import { computed, ref } from "vue";
import { SlideControls, SlideDeck } from "@guided-ui/slides-vue";
import { cards, scenes } from "./content";
import { record } from "./events";
import { controlLabels, deckStyle, settings } from "./settings";
import { messages } from "./words";

const props = defineProps<{ kind: "gallery" | "cards" }>();
const slides = computed(() =>
  (props.kind === "gallery" ? scenes : cards)
    .slice(0, settings.count)
    .map(({ id, label }) => ({ id, label })),
);
const chosen = ref("");
/** Removing the shown slide falls back to the last one left. */
const current = computed(
  () =>
    (
      slides.value.find(({ id }) => id === chosen.value) ??
      (chosen.value ? slides.value.at(-1) : slides.value[0])
    )?.id ?? null,
);
function move(id: string) {
  chosen.value = id;
  record(`update:current "${id}"`);
}
const scene = (id: string) => scenes.find((entry) => entry.id === id);
const card = (id: string) => cards.find((entry) => entry.id === id);
</script>

<template>
  <SlideDeck
    :slides="slides"
    :current="current"
    :label="kind === 'gallery' ? 'Fictional landscapes' : 'A fictional plan'"
    :transition="settings.transition"
    :loop="settings.loop"
    :can-next="settings.canNext"
    :can-previous="settings.canPrevious"
    :swipe="settings.swipe"
    :messages="{ ...messages(settings.language), ...controlLabels() }"
    :style="deckStyle()"
    @next="record('next')"
    @previous="record('previous')"
    @update:current="move"
  >
    <template #slide="{ slide, position, count }">
      <figure v-if="kind === 'gallery'" class="scene">
        <svg
          viewBox="0 0 320 180"
          preserveAspectRatio="xMidYMid slice"
          role="img"
          :aria-label="slide.label"
        >
          <rect width="320" height="180" :fill="scene(slide.id)?.sky" />
          <circle cx="250" cy="50" r="22" fill="#fff6d8" />
          <path
            d="M0 118 Q60 70 130 108 T320 92 V180 H0 Z"
            :fill="scene(slide.id)?.land"
            opacity="0.55"
          />
          <path
            d="M0 140 Q80 100 160 135 T320 125 V180 H0 Z"
            :fill="scene(slide.id)?.land"
          />
        </svg>
        <figcaption>{{ slide.label }}</figcaption>
      </figure>
      <article v-else class="card">
        <p class="quiet">{{ position }} of {{ count }}</p>
        <h2>{{ slide.label }}</h2>
        <p>{{ card(slide.id)?.text }}</p>
      </article>
    </template>
    <template #empty>
      <p class="empty">No slides to show.</p>
    </template>
    <SlideControls v-if="settings.controls" />
  </SlideDeck>
</template>
