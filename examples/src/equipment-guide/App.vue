<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref } from "vue";
import { useFlow } from "@brendenchu/flow-vue";
import { useDraft } from "../shared/useDraft";
import { useDemoSave } from "../shared/useDemoSave";
import { useActions } from "../shared/useActions";
import {
  choices,
  decodeAnswers,
  eligible,
  emptyAnswers,
  isChoice,
  steps,
} from "./model";
import type { StepId } from "./model";
import StepFrame from "../shared/StepFrame.vue";
import ChoiceGroup from "../shared/ChoiceGroup.vue";
import DemoFooter from "../shared/DemoFooter.vue";
import HubShape from "./components/HubShape.vue";
import ConnectionDiagram from "./components/ConnectionDiagram.vue";
import "../shared/steps.css";
import "./guide.css";

const identity = { id: "equipment-setup", revision: "1" } as const;
const answers = reactive(emptyAnswers());
const errors = reactive<Record<string, string>>({});
const frame = ref<InstanceType<typeof StepFrame>>();
const resetOpen = ref(false);
const widePath = ref(true);
let stopViewport: (() => void) | undefined;
const demo = useDemoSave();

function check(id: string) {
  if (!isChoice(id)) return true;
  Reflect.deleteProperty(errors, id);
  if (!(choices[id].options as readonly string[]).includes(answers[id])) {
    errors[id] = "Choose an option to continue.";
    return false;
  }
  return true;
}

const flow = useFlow({
  ...identity,
  steps: steps.map((step) => ({
    id: step.id,
    label: step.label,
    eligible: () => eligible(step.id, answers),
  })),
  validate: (id) =>
    check(id) ? { valid: true } : { valid: false, issues: { ...errors } },
  save: demo.save,
});
const draft = useDraft({
  key: "flow-demo:equipment:v1",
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
/** The step on screen: the current step, or the checklist once complete. */
const shown = computed<StepId>(
  () =>
    (flow.state.value.current ??
      (complete.value ? "finish" : "device")) as StepId,
);
const title = computed(
  () => steps.find((step) => step.id === shown.value)?.title ?? "",
);
const count = computed(() => flow.steps.value.length);
const position = computed(
  () => flow.steps.value.findIndex((entry) => entry.id === shown.value) + 1,
);
const done = computed(
  () => flow.steps.value.filter((entry) => entry.status === "done").length,
);
const instructions = computed<StepId>(() =>
  answers.connection === "Wireless" ? "wireless" : "wired",
);
const isInstruction = computed(
  () => shown.value === "wired" || shown.value === "wireless",
);
function pathLabel(id: string) {
  if (id === "wired" && !answers.connection) return "Instructions";
  return steps.find((step) => step.id === id)?.label ?? id;
}
const continueLabel = computed(() =>
  shown.value === "wired"
    ? "Cable connected"
    : shown.value === "wireless"
      ? "Pairing complete"
      : shown.value === "confirm"
        ? "Connection confirmed"
        : shown.value === "finish"
          ? "Finish setup"
          : "Continue",
);
const status = computed(() =>
  flow.state.value.pending === "validating"
    ? "Checking your choice…"
    : flow.state.value.pending === "saving"
      ? "Saving…"
      : "",
);
const deviceDescriptions: Record<string, string> = {
  "Demo Hub Mini": "A compact personal hub for a fictional desk.",
  "Demo Hub Studio": "A wider hub for a fictional shared workspace.",
};
const connectionDescriptions: Record<string, string> = {
  Wired: "Follow the matching blue markers from hub to desk dock.",
  Wireless: "Follow the pairing card and matching stars with Demo Beacon.",
};

function edit(value: string | string[]) {
  const id = shown.value;
  if (blocked.value || !isChoice(id) || typeof value !== "string") return;
  answers[id] = value;
  Reflect.deleteProperty(errors, id);
  actions.error.value = "";
  actions.retry.value = undefined;
}
function startOver() {
  if (!draft.startOver()) return;
  resetOpen.value = false;
  for (const key of Object.keys(errors)) Reflect.deleteProperty(errors, key);
  actions.error.value = "";
  actions.retry.value = undefined;
  frame.value?.focusHeading();
}
function retry() {
  const action = actions.retry.value;
  if (action) void run(action);
}

const restored = draft.load();
onMounted(() => {
  if (restored) frame.value?.focusHeading();
  const viewport = window.matchMedia("(min-width: 801px)");
  const update = () => {
    widePath.value = viewport.matches;
  };
  update();
  viewport.addEventListener("change", update);
  stopViewport = () => {
    viewport.removeEventListener("change", update);
  };
});
onBeforeUnmount(() => stopViewport?.());
</script>
<template>
  <div class="equipment-guide">
    <header class="site-header">
      <a href="/">Project brief demo</a
      ><a href="/equipment.html">Equipment guide demo</a
      ><span>Fictional equipment · Experimental</span>
    </header>
    <main>
      <div class="intro">
        <p class="eyebrow">EQUIPMENT SETUP GUIDE</p>
        <h1>One step at a time.</h1>
        <p>A small setup journey, shaped around your choices.</p>
        <p class="privacy">
          This is a fictional software demo; no real equipment is connected or
          checked. Drafts stay in this browser.
        </p>
      </div>
      <section
        v-if="draft.problem.value"
        class="notice"
        aria-label="Saved draft"
      >
        <h2>This setup draft can’t be restored</h2>
        <p role="alert">{{ draft.problem.value }}</p>
        <button type="button" @click="startOver">Start over</button>
      </section>
      <div class="guide-layout">
        <aside class="panel setup-overview">
          <p class="eyebrow desktop-path-label">YOUR SETUP PATH</p>
          <details class="setup-path" :open="widePath">
            <summary>Setup path</summary>
            <nav aria-label="Setup steps">
              <ol>
                <li
                  v-for="(entry, index) in flow.steps.value"
                  :key="entry.id"
                  :class="{
                    'step-current': entry.id === shown,
                    'step-complete': entry.status === 'done',
                  }"
                >
                  <span class="path-marker" aria-hidden="true">{{
                    entry.status === "done" ? "✓" : index + 1
                  }}</span><button
                    type="button"
                    :aria-current="entry.id === shown ? 'step' : undefined"
                    :disabled="blocked || !flow.canGoTo(entry.id)"
                    @click="run(() => flow.goTo(entry.id))"
                  >
                    {{ pathLabel(entry.id) }}</button
                  ><span v-if="entry.status === 'done'" class="sr-only"
                    >Completed</span
                  >
                </li>
              </ol>
            </nav>
          </details>
        </aside>
        <StepFrame ref="frame" :busy="busy" :step-id="shown">
          <template #progress
            ><div class="progress">
              <span
                >Step {{ position }} of {{ count }} ·
                {{ pathLabel(shown) }}</span
              ><span>{{ done }} of {{ count }} steps complete</span>
            </div>
            <progress
              :value="done"
              :max="count"
              aria-label="Completed setup steps"
          /></template>
          <form
            id="setup-questions"
            novalidate
            @submit.prevent="run(flow.next)"
          >
            <fieldset :disabled="blocked">
              <legend class="sr-only">{{ title }}</legend>
              <p class="eyebrow">{{ pathLabel(shown) }}</p>
              <h2 tabindex="-1">{{ title }}</h2>
              <template v-if="shown === 'device'"
                ><p class="page-intro">
                  Two imaginary hubs. The same focused setup, with a shape that
                  fits your space.
                </p>
                <ChoiceGroup
                  id="device"
                  :label="choices.device.label"
                  :options="choices.device.options"
                  :model-value="answers.device"
                  :error="errors.device"
                  @update:model-value="edit"
                  ><template #option="{ option }"
                    ><span class="device-card"
                      ><svg
                        viewBox="0 0 180 120"
                        aria-hidden="true"
                        focusable="false"
                      >
                        <HubShape :device="option" /></svg
                      ><span
                        ><strong>{{ option }}</strong
                        ><span class="choice-caption">{{
                          deviceDescriptions[option]
                        }}</span></span
                      ></span
                    ></template
                  ></ChoiceGroup
                ></template
              >
              <template v-else-if="shown === 'connection'"
                ><p class="page-intro">
                  Choose the path you want to explore with your
                  {{ answers.device }}.
                </p>
                <ChoiceGroup
                  id="connection"
                  :label="choices.connection.label"
                  :options="choices.connection.options"
                  :model-value="answers.connection"
                  :error="errors.connection"
                  @update:model-value="edit"
                  ><template #option="{ option }"
                    ><span
                      ><strong>{{ option }}</strong
                      ><span class="choice-caption">{{
                        connectionDescriptions[option]
                      }}</span></span
                    ></template
                  ></ChoiceGroup
                ></template
              >
              <template v-else-if="isInstruction">
                <p class="page-intro">
                  {{
                    shown === "wired"
                      ? "Follow the blue cable markers from your hub to the fictional desk dock."
                      : "Use the fictional pairing card and matching star symbols to pair your hub."
                  }}
                </p>
                <ConnectionDiagram
                  :device="answers.device"
                  :connection="answers.connection"
                />
                <ol v-if="shown === 'wired'" class="instruction-list">
                  <li>
                    <strong>Find the matching markers.</strong
                    ><span
                      >Identify the labels marked Blue on the
                      {{ answers.device }} and desk dock.</span
                    >
                  </li>
                  <li>
                    <strong>Place the demo cable.</strong
                    ><span
                      >Imagine joining those matching markers with the blue
                      cable.</span
                    >
                  </li>
                  <li>
                    <strong>Check the illustrated symbol.</strong
                    ><span
                      >Find the steady connection symbol shown on the fictional
                      dock.</span
                    >
                  </li>
                </ol>
                <ol v-else class="instruction-list">
                  <li>
                    <strong>Open the pairing card.</strong
                    ><span
                      >Imagine opening your {{ answers.device }}’s fictional
                      pairing card.</span
                    >
                  </li>
                  <li>
                    <strong>Select Demo Beacon.</strong
                    ><span
                      >Choose the imaginary station named Demo Beacon on that
                      card.</span
                    >
                  </li>
                  <li>
                    <strong>Compare the stars.</strong
                    ><span
                      >Find the matching star symbols shown beside the hub and
                      station.</span
                    >
                  </li>
                </ol>
              </template>
              <template v-else-if="shown === 'confirm'"
                ><p class="page-intro">
                  Review the path you have just followed.
                </p>
                <dl class="setup-summary">
                  <div>
                    <dt>Device</dt>
                    <dd>{{ answers.device }}</dd>
                  </div>
                  <div>
                    <dt>Connection</dt>
                    <dd>{{ answers.connection }}</dd>
                  </div>
                  <div>
                    <dt>Instruction confirmed</dt>
                    <dd>
                      {{
                        answers.connection === "Wired"
                          ? "Matching blue markers, demo cable and steady symbol."
                          : "Pairing card, Demo Beacon and matching stars."
                      }}
                    </dd>
                  </div>
                </dl>
                <div class="setup-edit-actions">
                  <button
                    type="button"
                    :disabled="blocked || !flow.canGoTo('device')"
                    @click="run(() => flow.goTo('device'))"
                  >
                    Change device</button
                  ><button
                    type="button"
                    :disabled="blocked || !flow.canGoTo('connection')"
                    @click="run(() => flow.goTo('connection'))"
                  >
                    Change connection
                  </button>
                </div></template
              >
              <template v-else-if="shown === 'finish'"
                ><p v-if="complete" class="success" role="status">
                  <strong>Demo setup complete.</strong> {{ answers.device }} ·
                  {{ answers.connection }}. You can revisit the choices below.
                </p>
                <p v-else class="page-intro">
                  Your applicable steps are confirmed. Finish when you are
                  ready.
                </p>
                <ul class="setup-checklist">
                  <li>
                    <span aria-hidden="true">✓</span
                    ><span
                      ><strong>Device chosen</strong>{{ answers.device }}</span
                    >
                  </li>
                  <li>
                    <span aria-hidden="true">✓</span
                    ><span
                      ><strong>Connection selected</strong
                      >{{ answers.connection }}</span
                    >
                  </li>
                  <li>
                    <span aria-hidden="true">✓</span
                    ><span
                      ><strong>Instruction confirmed</strong
                      >{{
                        answers.connection === "Wired"
                          ? "Cable connected"
                          : "Pairing complete"
                      }}</span
                    >
                  </li>
                  <li>
                    <span aria-hidden="true">✓</span
                    ><span
                      ><strong>Connection reviewed</strong>Ready to finish this
                      fictional setup.</span
                    >
                  </li>
                </ul>
                <div class="setup-edit-actions">
                  <button
                    type="button"
                    :disabled="blocked || !flow.canGoTo('device')"
                    @click="run(() => flow.goTo('device'))"
                  >
                    Change device</button
                  ><button
                    type="button"
                    :disabled="blocked || !flow.canGoTo('connection')"
                    @click="run(() => flow.goTo('connection'))"
                  >
                    Change connection</button
                  ><button
                    type="button"
                    :disabled="blocked || !flow.canGoTo(instructions)"
                    @click="run(() => flow.goTo(instructions))"
                  >
                    Review instructions
                  </button>
                </div></template
              >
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
              form="setup-questions"
              class="primary"
              type="submit"
              :disabled="blocked || complete"
            >
              {{ continueLabel
              }}<span v-if="shown !== 'finish'" aria-hidden="true"> →</span>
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
      </div>
      <DemoFooter
        v-model:latency="demo.latency.value"
        v-model:fail-next="demo.failNext.value"
        :busy="busy"
        @reset="resetOpen = true"
      />
      <section v-if="resetOpen" class="notice" aria-label="Confirm reset">
        <h2>Remove this setup draft?</h2>
        <p>This removes this guide’s saved draft and choices.</p>
        <button type="button" :disabled="busy" @click="startOver">
          Yes, delete draft</button
        ><button type="button" :disabled="busy" @click="resetOpen = false">
          Cancel
        </button>
      </section>
    </main>
  </div>
</template>
