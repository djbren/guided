<script setup lang="ts">
import { SlideDeck, SlideControls } from "@brendenchu/slides-vue";

/** Fictional scenes, drawn inline so the demo ships no images. */
const scenes = [
  { id: "harbour", label: "Harbour at dawn", sky: "#f6c7a1", land: "#2f5d7c" },
  { id: "meadow", label: "Meadow in summer", sky: "#bfe3f2", land: "#5b9a4a" },
  { id: "summit", label: "Summit in snow", sky: "#dfe8f5", land: "#7b8aa3" },
  { id: "dunes", label: "Dunes at dusk", sky: "#e9a6a6", land: "#d49a5b" },
];
const slides = scenes.map(({ id, label }) => ({ id, label }));
const scene = (id: string) => scenes.find((entry) => entry.id === id);
</script>

<template>
  <section class="demo" aria-labelledby="gallery-title">
    <h2 id="gallery-title">Image gallery</h2>
    <p>Slide transition, looping, keys and swipes.</p>
    <SlideDeck
      :slides="slides"
      label="Fictional landscapes"
      transition="slide"
      loop
    >
      <template #slide="{ slide }">
        <figure class="scene">
          <svg viewBox="0 0 320 180" role="img" :aria-label="slide.label">
            <rect width="320" height="180" :fill="scene(slide.id)?.sky" />
            <circle cx="250" cy="50" r="22" fill="#fff6d8" />
            <path
              d="M0 130 Q80 90 160 125 T320 115 V180 H0 Z"
              :fill="scene(slide.id)?.land"
            />
          </svg>
          <figcaption>{{ slide.label }}</figcaption>
        </figure>
      </template>
      <SlideControls />
    </SlideDeck>
  </section>
</template>
