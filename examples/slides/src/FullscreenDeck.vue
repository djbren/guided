<script setup lang="ts">
/**
 * A presentation-style deck that fills the browser window. The layout is
 * demo CSS only (fullscreen.css); Slides itself fixes no size.
 */
import { onMounted, ref } from "vue";
import { SlideDeck, SlideControls } from "@brendenchu/slides-vue";

const slides = [
  { id: "title", label: "Title" },
  { id: "problem", label: "The problem" },
  { id: "idea", label: "The idea" },
  { id: "thanks", label: "Thank you" },
];
const content: Record<string, { heading: string; body: string }> = {
  title: {
    heading: "A walking trail for the valley",
    body: "A fictional proposal. Use the arrow keys, swipe, or the buttons below.",
  },
  problem: {
    heading: "The problem",
    body: "The valley's paths stop at the river, so nobody walks the whole way.",
  },
  idea: {
    heading: "The idea",
    body: "Two footbridges and a marked loop join every path into one trail.",
  },
  thanks: {
    heading: "Thank you",
    body: "Questions are welcome. Press Home to start again.",
  },
};
const deck = ref<HTMLElement>();
// Put focus inside the deck so the arrow keys work straight away.
onMounted(() => {
  deck.value?.querySelector<HTMLElement>(".slides-viewport")?.focus();
});
</script>

<template>
  <div ref="deck" class="fill">
    <SlideDeck :slides="slides" label="A fictional proposal" transition="slide">
      <template #slide="{ slide, position, count }">
        <article class="screen" :class="`screen-${slide.id}`">
          <h1>{{ content[slide.id]?.heading }}</h1>
          <p>{{ content[slide.id]?.body }}</p>
          <p class="count" aria-hidden="true">{{ position }} / {{ count }}</p>
        </article>
      </template>
      <SlideControls />
    </SlideDeck>
  </div>
</template>
