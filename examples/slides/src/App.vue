<script setup lang="ts">
import GalleryDemo from "./GalleryDemo.vue";
import DeckDemo from "./DeckDemo.vue";
</script>

<template>
  <header class="intro">
    <h1>SlideDeck demos</h1>
    <p>
      Fictional content. Slides change with the buttons, arrow keys or a swipe.
    </p>
    <p><a href="/fullscreen.html">Full-viewport deck</a></p>
  </header>
  <GalleryDemo />
  <DeckDemo />
</template>
