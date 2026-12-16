<script setup lang="ts">
import { computed } from "vue";
const props = defineProps<{ device: string }>();
const mini = computed(() => props.device === "Demo Hub Mini");
</script>
<template>
  <g class="hub-shape">
    <rect
      :x="mini ? 30 : 0"
      y="8"
      :width="mini ? 120 : 180"
      height="100"
      rx="20"
      fill="#ffffff"
      stroke="#2458b8"
      stroke-width="3"
    />
    <path
      :d="mini ? 'M55 28 H125' : 'M25 28 H155'"
      stroke="#d5e2fa"
      stroke-width="5"
      stroke-linecap="round"
    />
    <text
      x="90"
      y="68"
      text-anchor="middle"
      fill="#173e85"
      font-size="16"
      font-weight="700"
      >{{ mini ? "MINI" : "STUDIO" }}</text
    >
    <circle cx="90" cy="88" r="4" fill="#2458b8" />
  </g>
</template>
