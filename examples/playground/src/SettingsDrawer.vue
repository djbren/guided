<script setup lang="ts">
import { computed, useId } from "vue";
import { example, groups, reset, settings } from "./settings";

const emit = defineEmits<{ close: [] }>();
const id = useId();
const shown = computed(() =>
  groups
    .map(({ title, fields }) => ({
      title,
      fields: fields.filter((field) => field.examples.includes(example.value)),
    }))
    .filter(({ fields }) => fields.length > 0),
);
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
</script>

<template>
  <aside class="drawer" aria-label="Settings">
    <header>
      <h2>Settings</h2>
      <button type="button" @click="reset">Reset</button>
      <button type="button" @click="emit('close')">Close</button>
    </header>
    <p v-if="reducedMotion" class="hint">
      Your system asks for reduced motion, so some transitions are simpler or
      off.
    </p>
    <fieldset v-for="group in shown" :key="group.title">
      <legend>{{ group.title }}</legend>
      <div v-for="field in group.fields" :key="field.key" class="field">
        <template v-if="field.kind === 'toggle'">
          <input
            :id="`${id}-${field.key}`"
            v-model="settings[field.key]"
            type="checkbox"
            :aria-describedby="
              field.hint ? `${id}-${field.key}-hint` : undefined
            "
          />
          <label :for="`${id}-${field.key}`">{{ field.label }}</label>
        </template>
        <template v-else>
          <label :for="`${id}-${field.key}`">{{ field.label }}</label>
          <select
            v-if="field.kind === 'choice'"
            :id="`${id}-${field.key}`"
            v-model="settings[field.key]"
            :aria-describedby="
              field.hint ? `${id}-${field.key}-hint` : undefined
            "
          >
            <option
              v-for="option in field.options"
              :key="option.value"
              :value="option.value"
            >
              {{ option.label }}
            </option>
          </select>
          <input
            v-else-if="field.kind === 'text'"
            :id="`${id}-${field.key}`"
            v-model="settings[field.key]"
            type="text"
          />
          <template v-else>
            <span class="value" aria-hidden="true">{{
              `${settings[field.key]} ${field.unit}`
            }}</span>
            <input
              :id="`${id}-${field.key}`"
              v-model.number="settings[field.key]"
              type="range"
              :min="field.min"
              :max="field.max"
              :step="field.step"
              :aria-valuetext="`${settings[field.key]} ${field.unit}`.trim()"
              :aria-describedby="
                field.hint ? `${id}-${field.key}-hint` : undefined
              "
            />
          </template>
        </template>
        <p v-if="field.hint" :id="`${id}-${field.key}-hint`" class="hint">
          {{ field.hint }}
        </p>
      </div>
    </fieldset>
  </aside>
</template>
