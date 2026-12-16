<script setup lang="ts">
import { computed } from "vue";
import HubShape from "./HubShape.vue";
const props = defineProps<{ device: string; connection: string }>();
const wired = computed(() => props.connection === "Wired");
const hubEdge = computed(() => (props.device === "Demo Hub Mini" ? 200 : 230));
const label = computed(() =>
  wired.value
    ? `${props.device} wired connection to the fictional desk dock`
    : `${props.device} wireless pairing with Demo Beacon and matching star symbols`,
);
</script>
<template>
  <svg
    class="connection-diagram"
    viewBox="0 0 640 260"
    role="img"
    :aria-label="label"
    focusable="false"
  >
    <rect
      x="1"
      y="1"
      width="638"
      height="258"
      rx="20"
      fill="#f0f5ff"
      stroke="#d0dcf0"
    />
    <text
      x="140"
      y="43"
      text-anchor="middle"
      fill="#4a5e76"
      font-size="12"
      letter-spacing="1"
    >
      YOUR HUB
    </text>
    <g transform="translate(50 70)"><HubShape :device="device" /></g>
    <text
      x="140"
      y="218"
      text-anchor="middle"
      fill="#172b45"
      font-size="15"
      font-weight="600"
    >
      {{ device }}
    </text>
    <rect
      x="435"
      y="78"
      width="155"
      height="100"
      rx="18"
      fill="#ffffff"
      stroke="#2458b8"
      stroke-width="3"
    />
    <template v-if="wired">
      <path
        :d="`M${hubEdge} 128 H435`"
        fill="none"
        stroke="#2458b8"
        stroke-width="6"
      />
      <circle :cx="hubEdge" cy="128" r="8" fill="#2458b8" />
      <circle cx="435" cy="128" r="8" fill="#2458b8" />
      <text :x="hubEdge + 10" y="102" fill="#173e85" font-size="12">BLUE</text>
      <text x="400" y="102" fill="#173e85" font-size="12">BLUE</text>
      <text x="320" y="158" text-anchor="middle" fill="#173e85" font-size="13">
        Demo cable
      </text>
      <text
        x="513"
        y="123"
        text-anchor="middle"
        fill="#172b45"
        font-size="15"
        font-weight="700"
      >
        DESK DOCK
      </text>
      <circle cx="476" cy="150" r="4" fill="#2458b8" />
      <text x="490" y="154" fill="#4a5e76" font-size="12">Steady symbol</text>
      <text x="513" y="218" text-anchor="middle" fill="#4a5e76" font-size="13">
        Fictional desk dock
      </text>
    </template>
    <template v-else>
      <path
        :d="`M${hubEdge + 18} 128 H420`"
        fill="none"
        stroke="#6e8fc9"
        stroke-width="3"
        stroke-dasharray="6 8"
      />
      <path
        :transform="`translate(${hubEdge} 128)`"
        d="M0 -11 L4 -4 L11 0 L4 4 L0 11 L-4 4 L-11 0 L-4 -4 Z"
        fill="#2458b8"
        stroke="#fff"
        stroke-width="2"
      />
      <path
        transform="translate(435 128)"
        d="M0 -11 L4 -4 L11 0 L4 4 L0 11 L-4 4 L-11 0 L-4 -4 Z"
        fill="#2458b8"
        stroke="#fff"
        stroke-width="2"
      />
      <text x="320" y="102" text-anchor="middle" fill="#173e85" font-size="13">
        Matching stars
      </text>
      <text
        x="513"
        y="123"
        text-anchor="middle"
        fill="#172b45"
        font-size="15"
        font-weight="700"
      >
        DEMO
      </text>
      <text
        x="513"
        y="145"
        text-anchor="middle"
        fill="#172b45"
        font-size="15"
        font-weight="700"
      >
        BEACON
      </text>
      <text x="513" y="218" text-anchor="middle" fill="#4a5e76" font-size="13">
        Fictional pairing station
      </text>
    </template>
  </svg>
</template>
