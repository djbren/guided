# @guided-ui/slides-vue

Vue components for showing slides in sequence, with transitions, keyboard and
swipe navigation, and the carousel accessibility pattern. A slide can be
anything a Vue slot can render.

## Install

```sh
npm install @guided-ui/slides-vue
```

Requires Vue 3.5.2 or later. Supports Chrome and Edge 111, Firefox 114 and
Safari 16.4, or later. The types need TypeScript 5.4 or later.

With the stylesheet, the `slide` transition does not mirror in right-to-left pages
in Chrome and Edge before 120.

## Example

```vue
<script setup lang="ts">
import { SlideControls, SlideDeck } from "@guided-ui/slides-vue";
import "@guided-ui/slides-vue/style.css";

const slides = [
  { id: "harbour", label: "Harbour at dawn" },
  { id: "meadow", label: "Meadow in summer" },
];
</script>

<template>
  <SlideDeck :slides="slides" label="Landscapes" transition="slide">
    <template #slide="{ slide }">
      <img :src="`/images/${slide.id}.jpg`" :alt="slide.label" />
    </template>
    <SlideControls />
  </SlideDeck>
</template>
```

The stylesheet is optional.

## Documentation

[Usage](../../docs/slides/README.md) · [Design](../../docs/slides/design.md)

Early development: minor versions may include breaking changes. Licence: MIT.
