/** The code for what is on screen, leaving out anything at its default. */
import { controlLabels, defaults, settings } from "./settings";
import type { ExampleId } from "./settings";

const quote = (text: string) =>
  text.replaceAll("&", "&amp;").replaceAll('"', "&quot;");

function deckProps(): string[] {
  return [
    settings.transition === defaults.transition
      ? ""
      : `transition="${settings.transition}"`,
    settings.swipe ? "" : ':swipe="false"',
  ];
}

function tag(name: string, attributes: readonly string[]): string {
  const lines = attributes.filter(Boolean).map((line) => `    ${line}`);
  return [`  <${name}`, ...lines, "  >"].join("\n");
}

function controls(): string {
  const { previousLabel, nextLabel } = controlLabels();
  const labels = [
    previousLabel === defaults.previousLabel
      ? ""
      : ` previous-label="${quote(previousLabel)}"`,
    nextLabel === defaults.nextLabel ? "" : ` next-label="${quote(nextLabel)}"`,
  ].join("");
  return `    <SlideControls${labels} />`;
}

function style(): string {
  const properties = [
    settings.duration === defaults.duration
      ? ""
      : `  --slides-duration: ${String(settings.duration)}ms;`,
    settings.easing === defaults.easing
      ? ""
      : `  --slides-easing: ${settings.easing};`,
    settings.gap === defaults.gap
      ? ""
      : `  --slides-gap: ${String(settings.gap)}rem;`,
  ].filter(Boolean);
  const blocks = properties.length
    ? [[".slides {", ...properties, "}"].join("\n")]
    : [];
  if (settings.transition === "zoom")
    blocks.push(`@media (prefers-reduced-motion: no-preference) {
  [data-slides-transition="zoom"] [data-slides-phase="entering"] {
    animation: zoom-in var(--slides-duration) var(--slides-easing) both;
  }
  [data-slides-transition="zoom"] [data-slides-phase="leaving"] {
    animation: zoom-out var(--slides-duration) var(--slides-easing) both;
  }
}
@keyframes zoom-in {
  from { opacity: 0; transform: scale(0.8); }
}
@keyframes zoom-out {
  to { opacity: 0; transform: scale(1.2); }
}`);
  return blocks.length ? `\n\n<style>\n${blocks.join("\n\n")}\n</style>` : "";
}

function slidesCode(kind: "gallery" | "cards"): string {
  const open = tag("SlideDeck", [
    'v-model:current="current"',
    ':slides="slides"',
    `label="${kind === "gallery" ? "Fictional landscapes" : "A fictional plan"}"`,
    ...deckProps(),
    settings.loop ? "loop" : "",
    settings.canNext ? "" : ':can-next="false"',
    settings.canPrevious ? "" : ':can-previous="false"',
  ]);
  const content =
    kind === "gallery"
      ? `<MyPicture :scene="slide.id" />`
      : `<MyCard :card="slide.id" />`;
  return `<script setup lang="ts">
import { ref } from "vue";
import { ${settings.controls ? "SlideControls, " : ""}SlideDeck } from "@guided-ui/slides-vue";
import "@guided-ui/slides-vue/style.css";
import { slides } from "./slides"; // { id, label }[]

const current = ref(slides[0]?.id ?? null);
</script>

<template>
${open}
    <template #slide="{ slide }">${content}</template>
    <template #empty>No slides to show.</template>${settings.controls ? `\n${controls()}` : ""}
  </SlideDeck>
</template>${style()}`;
}

function flowSetup(imports: string): string {
  const days =
    settings.daysStep === "never"
      ? ""
      : settings.daysStep === "always"
        ? `\n    { id: "days", label: "Volunteering days" },`
        : `
    {
      id: "days",
      label: "Volunteering days",
      eligible: () => answers.role === "Volunteering",
    },`;
  const validate = settings.validate
    ? `
  validate: (stepId) => {
    const issues = check(stepId, answers);
    return issues ? { valid: false, issues } : { valid: true };
  },`
    : "";
  const draft = settings.draft
    ? `

const saved = loadDraft();
if (saved) {
  // Answers first: they decide which steps apply.
  Object.assign(answers, saved.answers);
  restore(saved.flow); // "incompatible" once the revision has changed
}
watch([state, answers], () => saveDraft({ answers, flow: snapshot() }));`
    : "";
  return `<script setup lang="ts">
import { reactive${settings.draft ? ", watch" : ""} } from "vue";
import { useFlow } from "@guided-ui/flow-vue";
${imports}
const answers = reactive({ name: "", role: "", days: [] });
const { state, steps, next, back, goTo, canGoTo${settings.draft ? ", snapshot, restore" : ""} } = useFlow({
  id: "sign-up",
  revision: "${settings.revision}",
  steps: [
    { id: "name", label: "Your name" },
    { id: "role", label: "How you will join" },${days}
    { id: "review", label: "Review" },
  ],${validate}
  save: (stepId) => saveAnswers(stepId, answers),
});${draft}
</script>`;
}

function flowCode(): string {
  return `${flowSetup("")}

<template>
  <ol>
    <li v-for="step in steps" :key="step.id">
      <button type="button" :disabled="!canGoTo(step.id)" @click="goTo(step.id)">
        {{ step.label }}
      </button>
    </li>
  </ol>
  <form @submit.prevent="next()">
    <MyStep v-if="state.current" :step="state.current" :answers="answers" />
    <p v-else>You are signed up.</p>
    <button type="button" :disabled="!state.canBack" @click="back()">Back</button>
    <button :disabled="!state.canNext">Next</button>
  </form>
</template>`;
}

function togetherCode(): string {
  const open = tag("SlideDeck", [
    ':slides="steps"',
    ':current="state.current"',
    ':can-next="state.canNext"',
    ':can-previous="state.canBack"',
    'label="Sign-up"',
    ...deckProps(),
    '@next="next()"',
    '@previous="back()"',
    '@go="goTo"',
  ]);
  return `${flowSetup(`import { SlideControls, SlideDeck } from "@guided-ui/slides-vue";
import "@guided-ui/slides-vue/style.css";
`)}

<template>
${open}
    <template #slide="{ slide }">
      <MyStep :step="slide.id" :answers="answers" @finish="next()" />
    </template>
    <template #empty>You are signed up.</template>
${controls()}
  </SlideDeck>
</template>${style()}`;
}

export function snippet(example: ExampleId): string {
  if (example === "flow") return flowCode();
  if (example === "together") return togetherCode();
  return slidesCode(example);
}
