<script setup lang="ts">
/**
 * A fictional intake: Flow owns the steps, validation and saving; Slides shows
 * each step as a slide. Wired as both READMEs describe.
 */
import { reactive, watch } from "vue";
import { useFlow } from "@brendenchu/flow-vue";
import { SlideDeck, SlideControls } from "@brendenchu/slides-vue";

const key = "intake-demo:intake:v1";
const blank = () => ({ name: "", role: "", days: [] as string[] });
type Answers = ReturnType<typeof blank>;
const answers = reactive(blank());
const errors = reactive<Record<string, string>>({});
const roles = ["Visiting", "Volunteering"];
const weekdays = ["Saturday", "Sunday"];

function check(stepId: string): boolean {
  for (const field of Object.keys(errors))
    Reflect.deleteProperty(errors, field);
  if (stepId === "name" && !answers.name.trim())
    errors["name"] = "Please enter a name.";
  if (stepId === "role" && !answers.role) errors["role"] = "Choose one.";
  if (stepId === "days" && answers.days.length === 0)
    errors["days"] = "Choose at least one day.";
  return Object.keys(errors).length === 0;
}

const flow = useFlow({
  id: "intake",
  revision: "1",
  steps: [
    { id: "name", label: "Your name" },
    { id: "role", label: "How you will join" },
    {
      id: "days",
      label: "Volunteering days",
      eligible: () => answers.role === "Volunteering",
    },
    { id: "review", label: "Review" },
  ],
  validate: (stepId) =>
    check(stepId) ? { valid: true } : { valid: false, issues: { ...errors } },
});

function isAnswers(value: unknown): value is Answers {
  const saved = value as Partial<Answers> | null;
  return (
    typeof saved?.name === "string" &&
    typeof saved.role === "string" &&
    Array.isArray(saved.days)
  );
}
// Restore a saved draft: answers first, since eligibility reads them.
try {
  const saved = JSON.parse(localStorage.getItem(key) ?? "null") as {
    answers?: unknown;
    flow?: unknown;
  } | null;
  if (saved && isAnswers(saved.answers)) {
    Object.assign(answers, saved.answers);
    if (flow.restore(saved.flow).status !== "restored")
      Object.assign(answers, blank());
  }
} catch {
  // An unreadable draft starts over.
}
watch([flow.state, () => JSON.stringify(answers)], () => {
  localStorage.setItem(key, JSON.stringify({ answers, flow: flow.snapshot() }));
});

function startOver() {
  localStorage.removeItem(key);
  Object.assign(answers, blank());
  flow.restore({
    schema: 1,
    flow: "intake",
    revision: "1",
    current: null,
    completed: [],
  });
}
</script>

<template>
  <h1>Join the valley trail day</h1>
  <p class="lede">
    A fictional sign-up. SlideDeck shows the slides; Flow guides the steps.
  </p>
  <SlideDeck
    :slides="flow.steps.value"
    :current="flow.state.value.current"
    :can-next="flow.state.value.canNext"
    label="Sign-up"
    transition="slide"
    @next="flow.next()"
    @previous="flow.back()"
    @go="(id) => flow.goTo(id)"
  >
    <template #name>
      <h2>Your name</h2>
      <label for="name">Name</label>
      <input
        id="name"
        v-model="answers.name"
        type="text"
        :aria-invalid="errors.name ? 'true' : undefined"
        aria-describedby="name-error"
      />
      <p id="name-error" class="error">{{ errors.name }}</p>
    </template>
    <template #role>
      <fieldset>
        <legend><h2>How you will join</h2></legend>
        <label v-for="role in roles" :key="role">
          <input
            v-model="answers.role"
            type="radio"
            name="role"
            :value="role"
          />
          {{ role }}
        </label>
      </fieldset>
      <p class="error">{{ errors.role }}</p>
    </template>
    <template #days>
      <fieldset>
        <legend><h2>Volunteering days</h2></legend>
        <label v-for="day in weekdays" :key="day">
          <input v-model="answers.days" type="checkbox" :value="day" />
          {{ day }}
        </label>
      </fieldset>
      <p class="error">{{ errors.days }}</p>
    </template>
    <template #review>
      <h2>Review</h2>
      <dl>
        <dt>Name</dt>
        <dd>{{ answers.name }}</dd>
        <dt>Joining as</dt>
        <dd>{{ answers.role }}</dd>
        <template v-if="answers.role === 'Volunteering'">
          <dt>Days</dt>
          <dd>{{ answers.days.join(", ") }}</dd>
        </template>
      </dl>
      <button type="button" class="finish" @click="flow.next()">
        Send sign-up
      </button>
    </template>
    <template #empty>
      <div v-if="flow.state.value.status === 'complete'" role="status">
        <h2>Thanks, {{ answers.name }}</h2>
        <p>Your fictional sign-up is complete.</p>
        <button type="button" @click="flow.back()">Change something</button>
      </div>
    </template>
    <SlideControls />
  </SlideDeck>
  <button type="button" class="reset" @click="startOver">Start over</button>
</template>
