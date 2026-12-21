<!--
  Type-level check, read by the type check only: slides typed as plain
  `Slide[]` give `string` IDs, and every slot still has its own scope.
-->
<script setup lang="ts">
import type { Slide } from "@guided-ui/slides";
import { SlideDeck } from "../../src/index.js";

const slides: Slide[] = [{ id: "harbour", label: "Harbour at dawn" }];
function any(id: string): string {
  return id;
}
</script>

<template>
  <SlideDeck :slides="slides" label="Gallery" current="anything" @go="any">
    <template #slide="{ slide, position }"
      >{{ slide.id }} {{ position }}</template
    >
    <template #harbour="{ slide }">{{ slide.label }}</template>
    <template #empty="{ validity, diagnostics }"
      >{{ validity }} {{ diagnostics.length }}</template
    >
  </SlideDeck>
</template>
