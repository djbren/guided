<script setup lang="ts">
import { computed } from "vue";
import { sections, summarySteps } from "../model";
import type { Answers } from "../model";
const props = defineProps<{
  answers: Answers;
  currentSection?: string;
  review?: boolean;
  disabled?: boolean;
  canEdit?: (id: string) => boolean;
}>();
const emit = defineEmits<{ edit: [id: string] }>();
const grouped = computed(() =>
  sections
    .filter((section) => section !== "Review")
    .map((section) => ({
      title: section,
      steps: summarySteps(props.answers).filter(
        (step) => step.section === section,
      ),
    })),
);
</script>
<template>
  <div class="brief-summary" :class="{ 'brief-summary-review': review }">
    <section
      v-for="section in grouped"
      :key="section.title"
      :class="{ 'summary-current': currentSection === section.title }"
    >
      <h3>
        {{ section.title
        }}<span
          v-if="!review && currentSection === section.title"
          class="summary-editing"
          >Editing</span
        >
      </h3>
      <p v-if="!section.steps.length" class="answer-hint">
        Choose a project type to see its requirements.
      </p>
      <div v-for="step in section.steps" :key="step.id" class="summary-step">
        <div v-if="review" class="summary-step-title">
          <h4>{{ step.title }}</h4>
          <button
            type="button"
            :disabled="disabled || !canEdit?.(step.id)"
            :aria-label="`Edit ${step.title}`"
            @click="emit('edit', step.id)"
          >
            Edit
          </button>
        </div>
        <dl>
          <template v-for="entry in step.entries" :key="entry.key"
            ><dt>{{ entry.label }}</dt>
            <dd
              :class="{ 'summary-unanswered': entry.value === 'Not answered' }"
            >
              {{ entry.value }}
            </dd></template
          >
        </dl>
      </div>
    </section>
  </div>
</template>
