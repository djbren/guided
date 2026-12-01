<script setup lang="ts">
import { computed, nextTick, onMounted, reactive, ref } from "vue";
import { useFlow } from "@brendenchu/flow-vue";
import { useDraft } from "../shared/useDraft";
import { useDemoSave } from "../shared/useDemoSave";
import { useActions } from "../shared/useActions";
import {
  applies,
  briefText,
  choices,
  decodeAnswers,
  emptyAnswers,
  sections,
  stepFields,
  steps,
  validateStep,
} from "./model";
import type { AnswerKey, Answers, MultiKey, TextKey } from "./model";
import StepFrame from "../shared/StepFrame.vue";
import ChoiceGroup from "../shared/ChoiceGroup.vue";
import DemoFooter from "../shared/DemoFooter.vue";
import TextAnswer from "./components/TextAnswer.vue";
import BriefSummary from "./components/BriefSummary.vue";
import "../shared/steps.css";
import "./brief.css";

const identity = { id: "project-brief", revision: "1" } as const;
const answers = reactive(emptyAnswers());
const errors = reactive<Record<string, string>>({});
const frame = ref<InstanceType<typeof StepFrame>>();
const resetOpen = ref(false);
const demo = useDemoSave();

function check(id: string) {
  const found = validateStep(id, answers);
  for (const key of stepFields[id] ?? []) Reflect.deleteProperty(errors, key);
  Object.assign(errors, found);
  return Object.keys(found).length === 0;
}

const flow = useFlow({
  ...identity,
  steps: steps.map((step) => ({
    id: step.id,
    label: step.title,
    ...(step.branch ? { eligible: () => applies(step, answers) } : {}),
  })),
  validate: (id) =>
    check(id) ? { valid: true } : { valid: false, issues: { ...errors } },
  save: demo.save,
});
const draft = useDraft({
  key: "flow-demo:brief:v1",
  ...identity,
  flow,
  answers,
  initial: emptyAnswers,
  decode: decodeAnswers,
});

const busy = computed(() => flow.state.value.pending !== null);
const blocked = computed(() => busy.value || draft.problem.value !== "");
const actions = useActions(frame, () => blocked.value);
const { run } = actions;
const complete = computed(() => flow.state.value.status === "complete");
/** The step on screen: the current step, or the review once complete. */
const shown = computed(
  () =>
    flow.state.value.current ?? (complete.value ? "review" : "project-type"),
);
const step = computed(() => {
  const found = steps.find((candidate) => candidate.id === shown.value);
  if (!found) throw new Error("Unknown brief step.");
  return found;
});
const isReview = computed(() => shown.value === "review");
const count = computed(() => flow.steps.value.length);
const position = computed(
  () => flow.steps.value.findIndex((entry) => entry.id === shown.value) + 1,
);
const done = computed(
  () => flow.steps.value.filter((entry) => entry.status === "done").length,
);
const sectionLinks = computed(() =>
  sections.map((section) => ({
    title: section,
    target: flow.steps.value.find(
      (entry) =>
        steps.find((candidate) => candidate.id === entry.id)?.section ===
        section,
    )?.id,
  })),
);
const status = computed(() =>
  flow.state.value.pending === "validating"
    ? "Checking answers…"
    : flow.state.value.pending === "saving"
      ? "Saving…"
      : "",
);

function edit<K extends AnswerKey>(id: K, value: Answers[K]) {
  if (blocked.value) return;
  answers[id] = value;
  Reflect.deleteProperty(errors, id);
  actions.error.value = "";
  actions.retry.value = undefined;
}
function text(id: TextKey, value: string) {
  edit(id, value);
}
function selection(id: TextKey | MultiKey, value: string | string[]) {
  if (Array.isArray(answers[id]) && Array.isArray(value))
    edit(id as MultiKey, value);
  else if (typeof answers[id] === "string" && typeof value === "string")
    text(id as TextKey, value);
}
function download() {
  const url = URL.createObjectURL(
    new Blob([briefText(answers)], { type: "text/plain;charset=utf-8" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = "project-brief.txt";
  link.click();
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}
async function startOver() {
  if (!draft.startOver()) return;
  resetOpen.value = false;
  for (const key of Object.keys(errors)) Reflect.deleteProperty(errors, key);
  actions.error.value = "";
  actions.retry.value = undefined;
  await nextTick();
  frame.value?.focusHeading();
}
function retry() {
  const action = actions.retry.value;
  if (action) void run(action);
}

const restored = draft.load();
onMounted(() => {
  if (restored) frame.value?.focusHeading();
});
</script>
<template>
  <div class="brief-builder">
    <header class="site-header">
      <a href="/">Project brief demo</a
      ><a href="/equipment.html">Equipment guide demo</a
      ><span>Fictional portfolio demo · Experimental</span>
    </header>
    <main>
      <div class="intro">
        <p class="eyebrow">PROJECT BRIEF BUILDER</p>
        <h1>A clearer starting point.</h1>
        <p>One idea. A few focused decisions. A brief you can build on.</p>
        <p class="privacy">
          Drafts stay in this browser. Use fictional answers; do not enter
          sensitive information.
        </p>
      </div>
      <section
        v-if="draft.problem.value"
        class="notice"
        aria-label="Saved draft"
      >
        <h2>This draft can’t be restored</h2>
        <p role="alert">{{ draft.problem.value }}</p>
        <button type="button" @click="startOver">Start over</button>
      </section>
      <div class="workspace">
        <StepFrame ref="frame" :busy="busy" :step-id="shown">
          <template #progress>
            <div class="progress">
              <span
                >Step {{ position }} of {{ count }} · {{ step.section }}</span
              ><span>{{ done }} of {{ count }} steps complete</span>
            </div>
            <progress :value="done" :max="count" aria-label="Completed steps" />
            <nav aria-label="Brief sections" class="section-path">
              <button
                v-for="(section, index) in sectionLinks"
                :key="section.title"
                type="button"
                :aria-current="
                  step.section === section.title ? 'step' : undefined
                "
                :disabled="
                  blocked ||
                  section.target === undefined ||
                  !flow.canGoTo(section.target)
                "
                @click="
                  section.target !== undefined &&
                  run(() => flow.goTo(section.target!))
                "
              >
                <span class="section-number" aria-hidden="true">{{
                  index + 1
                }}</span>{{ section.title }}
              </button>
            </nav>
          </template>
          <form
            id="brief-questions"
            novalidate
            @submit.prevent="run(flow.next)"
          >
            <fieldset :disabled="blocked">
              <legend class="sr-only">{{ step.title }}</legend>
              <p class="eyebrow">{{ step.section }}</p>
              <h2 tabindex="-1">{{ step.title }}</h2>
              <p v-if="complete" role="status" class="success">
                Your brief is complete. Download it or revisit a section
                whenever you need.
              </p>
              <template v-if="shown === 'project-type'"
                ><p class="page-intro">
                  Choose the kind of project you have in mind. We’ll ask only
                  what applies.
                </p>
                <ChoiceGroup
                  id="type"
                  label="Project type"
                  :options="choices.type"
                  :model-value="answers.type"
                  :error="errors.type"
                  @update:model-value="selection('type', $event)"
              /></template>
              <template v-else-if="shown === 'description'"
                ><p class="page-intro">
                  A few sentences are enough. You can refine the details as you
                  go.
                </p>
                <TextAnswer
                  id="description"
                  label="Describe your project"
                  multiline
                  :model-value="answers.description"
                  :error="errors.description"
                  @update:model-value="text('description', $event)"
              /></template>
              <template v-else-if="shown === 'website-purpose'"
                ><TextAnswer
                  id="websitePurpose"
                  label="What should the website help people do?"
                  :model-value="answers.websitePurpose"
                  :error="errors.websitePurpose"
                  hint="For example, discover activities or understand a service."
                  @update:model-value="text('websitePurpose', $event)"
              /></template>
              <template v-else-if="shown === 'website-requirements'">
                <ChoiceGroup
                  id="websitePages"
                  label="Which pages do you need?"
                  multiple
                  :options="choices.websitePages"
                  :model-value="answers.websitePages"
                  :error="errors.websitePages"
                  @update:model-value="selection('websitePages', $event)"
                  ><TextAnswer
                    v-if="answers.websitePages.includes('Other')"
                    id="websitePagesOther"
                    label="Other pages"
                    :model-value="answers.websitePagesOther"
                    :error="errors.websitePagesOther"
                    @update:model-value="text('websitePagesOther', $event)"
                /></ChoiceGroup>
                <ChoiceGroup
                  id="websiteFeatures"
                  label="Which features are essential?"
                  multiple
                  optional
                  hint="Leave these unchecked if you need no additional features."
                  :options="choices.websiteFeatures"
                  :model-value="answers.websiteFeatures"
                  :error="errors.websiteFeatures"
                  @update:model-value="selection('websiteFeatures', $event)"
                  ><TextAnswer
                    v-if="answers.websiteFeatures.includes('Other')"
                    id="websiteFeaturesOther"
                    label="Other features"
                    :model-value="answers.websiteFeaturesOther"
                    :error="errors.websiteFeaturesOther"
                    @update:model-value="text('websiteFeaturesOther', $event)"
                /></ChoiceGroup>
                <ChoiceGroup
                  id="websiteContent"
                  label="How ready is your content?"
                  :options="choices.websiteContent"
                  :model-value="answers.websiteContent"
                  :error="errors.websiteContent"
                  @update:model-value="selection('websiteContent', $event)"
                />
              </template>
              <template v-else-if="shown === 'app-purpose'"
                ><TextAnswer
                  id="appUsers"
                  label="Who will use the app?"
                  hint="Describe the roles using the tool, such as volunteer coordinators."
                  :model-value="answers.appUsers"
                  :error="errors.appUsers"
                  @update:model-value="text('appUsers', $event)" /><TextAnswer
                  id="appTask"
                  label="What is their main task?"
                  :model-value="answers.appTask"
                  :error="errors.appTask"
                  @update:model-value="text('appTask', $event)"
              /></template>
              <template v-else-if="shown === 'app-requirements'"
                ><ChoiceGroup
                  id="appCapabilities"
                  label="Which capabilities are essential?"
                  multiple
                  :options="choices.appCapabilities"
                  :model-value="answers.appCapabilities"
                  :error="errors.appCapabilities"
                  @update:model-value="selection('appCapabilities', $event)"
                  ><TextAnswer
                    v-if="answers.appCapabilities.includes('Other')"
                    id="appCapabilitiesOther"
                    label="Other capabilities"
                    :model-value="answers.appCapabilitiesOther"
                    :error="errors.appCapabilitiesOther"
                    @update:model-value="
                      text('appCapabilitiesOther', $event)
                    " /></ChoiceGroup
                ><ChoiceGroup
                  id="appPlatforms"
                  label="Where should it run?"
                  :options="choices.appPlatforms"
                  :model-value="answers.appPlatforms"
                  :error="errors.appPlatforms"
                  @update:model-value="
                    selection('appPlatforms', $event)
                  " /><TextAnswer
                  id="appWorkflows"
                  label="Describe the essential workflows"
                  optional
                  multiline
                  :model-value="answers.appWorkflows"
                  :error="errors.appWorkflows"
                  @update:model-value="text('appWorkflows', $event)"
              /></template>
              <template v-else-if="shown === 'integration-purpose'"
                ><TextAnswer
                  id="integrationSystems"
                  label="Which fictional systems need to connect?"
                  :model-value="answers.integrationSystems"
                  :error="errors.integrationSystems"
                  @update:model-value="
                    text('integrationSystems', $event)
                  " /><TextAnswer
                  id="integrationData"
                  label="What information should move between them?"
                  :model-value="answers.integrationData"
                  :error="errors.integrationData"
                  @update:model-value="text('integrationData', $event)"
              /></template>
              <template v-else-if="shown === 'integration-requirements'"
                ><ChoiceGroup
                  id="integrationDirection"
                  label="Which direction?"
                  :options="choices.integrationDirection"
                  :model-value="answers.integrationDirection"
                  :error="errors.integrationDirection"
                  @update:model-value="
                    selection('integrationDirection', $event)
                  " /><ChoiceGroup
                  id="integrationFrequency"
                  label="How often?"
                  :options="choices.integrationFrequency"
                  :model-value="answers.integrationFrequency"
                  :error="errors.integrationFrequency"
                  @update:model-value="
                    selection('integrationFrequency', $event)
                  "
              /></template>
              <template v-else-if="shown === 'audience'"
                ><TextAnswer
                  id="audience"
                  label="Who is the intended audience?"
                  hint="Who ultimately benefits? For an app, this might be community members, while coordinators use the tool. These groups can be the same."
                  :model-value="answers.audience"
                  :error="errors.audience"
                  @update:model-value="text('audience', $event)"
              /></template>
              <template v-else-if="shown === 'goals'"
                ><TextAnswer
                  id="goals"
                  label="What would success look like?"
                  multiline
                  :model-value="answers.goals"
                  :error="errors.goals"
                  @update:model-value="text('goals', $event)" /><TextAnswer
                  id="constraints"
                  label="What constraints should the project respect?"
                  optional
                  multiline
                  :model-value="answers.constraints"
                  :error="errors.constraints"
                  @update:model-value="
                    text('constraints', $event)
                  " /><TextAnswer
                  id="timeline"
                  label="What is your desired timeline?"
                  optional
                  :model-value="answers.timeline"
                  :error="errors.timeline"
                  @update:model-value="text('timeline', $event)"
              /></template>
              <template v-else-if="isReview"
                ><p class="page-intro">
                  Here’s your starting point. Only the requirements for your
                  selected project type appear below.
                </p>
                <BriefSummary
                  :answers="answers"
                  review
                  :disabled="blocked"
                  :can-edit="flow.canGoTo"
                  @edit="run(() => flow.goTo($event))"
              /></template>
            </fieldset>
          </form>
          <template #back
            ><button
              type="button"
              :disabled="blocked || !flow.state.value.canBack"
              @click="run(flow.back)"
            >
              ← Back
            </button></template
          >
          <template #controls
            ><button
              v-if="isReview"
              type="button"
              :disabled="busy"
              @click="download"
            >
              Download brief</button
            ><button
              class="primary"
              form="brief-questions"
              type="submit"
              :disabled="blocked || complete"
            >
              {{ isReview ? "Finish brief" : "Continue"
              }}<span v-if="!isReview" aria-hidden="true"> →</span>
            </button></template
          >
          <template #feedback>
            <p role="status" aria-live="polite">{{ status }}</p>
            <div v-if="actions.error.value" class="notice">
              <p role="alert">{{ actions.error.value }}</p>
              <button
                v-if="actions.retry.value"
                type="button"
                :disabled="busy"
                @click="retry"
              >
                Retry
              </button>
            </div>
            <p v-if="draft.error.value" class="notice" role="alert">
              {{ draft.error.value }}
            </p>
          </template>
        </StepFrame>
        <aside
          class="panel preview brief-preview"
          aria-label="Live brief preview"
        >
          <p class="eyebrow">YOUR BRIEF SO FAR</p>
          <h2>A plan, taking shape.</h2>
          <p class="answer-hint">
            Your applicable answers, gathered as you go.
          </p>
          <BriefSummary :answers="answers" :current-section="step.section" />
        </aside>
      </div>
      <DemoFooter
        v-model:latency="demo.latency.value"
        v-model:fail-next="demo.failNext.value"
        :busy="busy"
        @reset="resetOpen = true"
      />
      <section v-if="resetOpen" class="notice" aria-label="Confirm reset">
        <h2>Remove this draft?</h2>
        <p>This deletes the saved draft and all answers for this example.</p>
        <button type="button" :disabled="busy" @click="startOver">
          Yes, delete draft</button
        ><button type="button" :disabled="busy" @click="resetOpen = false">
          Cancel
        </button>
      </section>
    </main>
  </div>
</template>
