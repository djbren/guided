<script setup lang="ts">
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  watch,
} from "vue";
import FlowExample from "./FlowExample.vue";
import SettingsDrawer from "./SettingsDrawer.vue";
import SlidesExample from "./SlidesExample.vue";
import StressExample from "./StressExample.vue";
import TogetherExample from "./TogetherExample.vue";
import { events } from "./events";
import { address, example, examples, settings } from "./settings";
import type { ExampleId } from "./settings";
import { snippet } from "./snippet";

// On a small screen the drawer covers half the page, so it starts closed.
const wide = matchMedia("(min-width: 60rem)");
const open = ref(wide.matches);
const stage = ref<HTMLElement>();
const toggle = ref<HTMLButtonElement>();
const copied = ref("");
const about = computed(
  () => examples.find(({ id }) => id === example.value)?.about,
);
const code = computed(() => snippet(example.value));

watch(address, (url) => {
  history.replaceState(null, "", url);
});
watch(code, () => {
  copied.value = "";
});

function choose(id: ExampleId) {
  if (id === example.value) return;
  example.value = id;
  events.value = [];
}
async function openDrawer() {
  open.value = true;
  await nextTick();
  if (!wide.matches) stage.value?.scrollIntoView();
}
async function close() {
  open.value = false;
  await nextTick();
  toggle.value?.focus();
}
async function copy() {
  try {
    await navigator.clipboard.writeText(code.value);
    copied.value = "Copied";
  } catch {
    copied.value = "Could not copy. Select the code instead.";
  }
}
function escape(event: KeyboardEvent) {
  if (event.key === "Escape" && open.value) void close();
}
onMounted(() => {
  document.addEventListener("keydown", escape);
});
onBeforeUnmount(() => {
  document.removeEventListener("keydown", escape);
});
</script>

<template>
  <div
    class="page"
    :class="{ 'with-drawer': open, window: settings.width === 'window' }"
  >
    <header class="bar">
      <h1>Guided playground</h1>
      <nav aria-label="Examples">
        <button
          v-for="entry in examples"
          :key="entry.id"
          type="button"
          :aria-current="entry.id === example ? 'true' : undefined"
          @click="choose(entry.id)"
        >
          {{ entry.title }}
        </button>
      </nav>
      <button
        ref="toggle"
        type="button"
        class="primary"
        :aria-expanded="open"
        @click="open ? close() : openDrawer()"
      >
        Settings
      </button>
    </header>
    <main>
      <p class="about">{{ about }}</p>
      <div
        ref="stage"
        class="stage"
        :class="settings.width"
        :dir="settings.rtl ? 'rtl' : 'ltr'"
      >
        <FlowExample v-if="example === 'flow'" :key="settings.revision" />
        <TogetherExample
          v-else-if="example === 'together'"
          :key="settings.revision"
        />
        <StressExample
          v-else-if="example === 'stress'"
          :key="settings.stressSteps"
        />
        <SlidesExample v-else :key="example" :kind="example" />
      </div>
      <div class="panels">
        <section aria-labelledby="code-title">
          <header>
            <h2 id="code-title">Code</h2>
            <span role="status">{{ copied }}</span>
            <button type="button" @click="copy">Copy</button>
          </header>
          <!-- eslint-disable-next-line vuejs-accessibility/no-static-element-interactions -- focusable so the keyboard can scroll it. -->
          <pre
            tabindex="0"
            role="region"
            aria-label="Code for this example"
          ><code>{{ code }}</code></pre>
        </section>
        <section aria-labelledby="events-title">
          <header><h2 id="events-title">Events</h2></header>
          <ol v-if="events.length" class="events">
            <li v-for="event in events" :key="event.id">
              <code>{{ event.text }}</code>
            </li>
          </ol>
          <p v-else class="hint">Use the example to see what it reports.</p>
        </section>
      </div>
    </main>
    <SettingsDrawer v-if="open" @close="close" />
  </div>
</template>
