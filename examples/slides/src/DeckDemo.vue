<script setup lang="ts">
import { ref } from "vue";
import { SlideDeck, SlideControls } from "@brendenchu/slides-vue";

const slides = [
  { id: "intro", label: "Introduction" },
  { id: "plan", label: "The plan" },
  { id: "voices", label: "What people said" },
  { id: "next", label: "Next steps" },
];
const content: Record<string, { heading: string; points: string[] }> = {
  plan: {
    heading: "The plan",
    points: ["Map the routes", "Recruit volunteers", "Open in spring"],
  },
  next: {
    heading: "Next steps",
    points: ["Share the brief", "Book the venue", "Review in a month"],
  },
};
const current = ref("intro");
</script>

<template>
  <section class="demo" aria-labelledby="deck-title">
    <h2 id="deck-title">Content deck</h2>
    <p>
      Fade transition, <code>v-model:current</code> and a hand-written slide.
    </p>
    <nav aria-label="Deck contents" class="jump">
      <button
        v-for="slide in slides"
        :key="slide.id"
        type="button"
        :aria-current="slide.id === current ? 'true' : undefined"
        @click="current = slide.id"
      >
        {{ slide.label }}
      </button>
    </nav>
    <SlideDeck
      v-model:current="current"
      :slides="slides"
      label="A fictional plan"
    >
      <template #intro>
        <div class="card intro">
          <h3>A walking trail for the valley</h3>
          <p>A fictional community proposal, in four slides.</p>
        </div>
      </template>
      <template #voices>
        <blockquote class="card">
          <p>“We would walk it every weekend.”</p>
          <footer>A fictional neighbour</footer>
        </blockquote>
      </template>
      <template #slide="{ slide }">
        <div class="card">
          <h3>{{ content[slide.id]?.heading }}</h3>
          <ul>
            <li v-for="point in content[slide.id]?.points" :key="point">
              {{ point }}
            </li>
          </ul>
        </div>
      </template>
      <SlideControls />
    </SlideDeck>
  </section>
</template>
