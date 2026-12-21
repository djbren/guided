<!--
  Type-level checks for <SlideDeck>'s slide IDs, read by the type check only:
  each @vue-expect-error must be an error, and everything else must compile.
-->
<script setup lang="ts">
import { SlideControls, SlideDeck } from "../../src/index.js";

const slides = [
  { id: "harbour", label: "Harbour at dawn" },
  { id: "meadow", label: "Meadow in summer" },
] as const;
type Id = (typeof slides)[number]["id"];

/** Accepts only the deck's IDs, so passing a plain string fails. */
function known(id: Id): Id {
  return id;
}
function unrelated(id: "other"): string {
  return id;
}
</script>

<template>
  <SlideDeck
    :slides="slides"
    label="Gallery"
    current="harbour"
    @go="known"
    @update:current="known"
  >
    <template #slide="{ slide }">{{ known(slide.id) }}</template>
    <template #harbour="{ slide }">{{ known(slide.id) }}</template>
    <template #empty="{ validity }">{{ validity }}</template>
    <SlideControls />
  </SlideDeck>

  <!-- @vue-expect-error -- "harbor" is not one of the slides. -->
  <SlideDeck :slides="slides" label="Gallery" current="harbor" />

  <!-- @vue-expect-error -- the go event gives the deck's IDs. -->
  <SlideDeck :slides="slides" label="Gallery" @go="unrelated" />

  <SlideDeck :slides="slides" label="Gallery">
    <!-- @vue-expect-error -- no slide is called "harbor". -->
    <template #harbor>Misspelled</template>
  </SlideDeck>
</template>
