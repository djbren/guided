<script setup lang="ts">
import { computed, nextTick, ref, watch } from "vue";
import type { Journey } from "./journey";

const props = defineProps<{ step: string; journey: Journey }>();
// The answers are the journey's own reactive object, not this prop's value.
const answers = computed(() => props.journey.answers);
/** A leaving slide is still on screen, and the problem is not about it. */
const problem = computed(() =>
  props.journey.state.value.current === props.step
    ? props.journey.problem.value
    : "",
);
const root = ref<HTMLElement>();
watch(props.journey.refusals, async () => {
  if (props.journey.state.value.current !== props.step) return;
  await nextTick();
  root.value?.querySelector("input")?.focus();
});
const roles = ["Visiting", "Volunteering"];
const weekdays = ["Saturday", "Sunday"];
const review = computed(() =>
  (
    [
      { step: "name", label: "Name", value: answers.value.name },
      { step: "role", label: "Joining as", value: answers.value.role },
      { step: "days", label: "Days", value: answers.value.days.join(", ") },
    ] as const
  ).filter(({ step }) =>
    props.journey.steps.value.some((entry) => entry.id === step),
  ),
);
</script>

<template>
  <div ref="root" class="step">
    <label v-if="step === 'name'" class="answer">
      Name
      <input
        v-model="answers.name"
        type="text"
        autocomplete="off"
        :aria-invalid="problem ? 'true' : undefined"
        :aria-describedby="`problem-${step}`"
      />
    </label>
    <fieldset v-else-if="step === 'role'" :aria-describedby="`problem-${step}`">
      <legend>Are you visiting or volunteering?</legend>
      <label v-for="role in roles" :key="role">
        <input v-model="answers.role" type="radio" name="role" :value="role" />
        {{ role }}
      </label>
    </fieldset>
    <fieldset v-else-if="step === 'days'" :aria-describedby="`problem-${step}`">
      <legend>Which days suit you?</legend>
      <label v-for="day in weekdays" :key="day">
        <input v-model="answers.days" type="checkbox" :value="day" />
        {{ day }}
      </label>
    </fieldset>
    <dl v-else>
      <div v-for="answer in review" :key="answer.step">
        <dt>{{ answer.label }}</dt>
        <dd>{{ answer.value || "Not given" }}</dd>
        <button
          type="button"
          :aria-label="`Edit ${answer.label}`"
          :disabled="!journey.canGoTo(answer.step)"
          @click="journey.goTo(answer.step)"
        >
          Edit
        </button>
      </div>
    </dl>
    <p :id="`problem-${step}`" class="problem" role="alert">{{ problem }}</p>
  </div>
</template>
