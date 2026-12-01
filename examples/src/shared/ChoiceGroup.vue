<script setup lang="ts">
const props = defineProps<{
  id: string;
  label: string;
  options: readonly string[];
  modelValue: string | string[];
  multiple?: boolean;
  optional?: boolean;
  error?: string | undefined;
  hint?: string;
}>();
const emit = defineEmits<{ "update:modelValue": [value: string | string[]] }>();
function selected(option: string) {
  return Array.isArray(props.modelValue)
    ? props.modelValue.includes(option)
    : props.modelValue === option;
}
function change(option: string, checked: boolean) {
  if (!props.multiple) {
    emit("update:modelValue", option);
    return;
  }
  const previous = Array.isArray(props.modelValue) ? props.modelValue : [];
  emit(
    "update:modelValue",
    checked
      ? [...previous, option]
      : previous.filter((value) => value !== option),
  );
}
</script>
<template>
  <fieldset
    class="choice-group"
    :class="{ 'choice-group-multiple': multiple }"
    :aria-invalid="error ? 'true' : undefined"
    :aria-describedby="
      [hint ? `${id}-hint` : '', error ? `${id}-error` : '']
        .filter(Boolean)
        .join(' ') || undefined
    "
  >
    <legend>
      {{ label }} <span v-if="optional" class="optional">(optional)</span>
    </legend>
    <p v-if="hint" :id="`${id}-hint`" class="answer-hint">{{ hint }}</p>
    <div class="choice-options">
      <label
        v-for="(option, index) in options"
        :key="option"
        class="choice-option"
        :class="{ selected: selected(option) }"
        :for="`${id}-${index}`"
      >
        <input
          :id="`${id}-${index}`"
          :name="id"
          :type="multiple ? 'checkbox' : 'radio'"
          :value="option"
          :checked="selected(option)"
          :aria-invalid="error ? 'true' : undefined"
          :aria-describedby="error ? `${id}-error` : undefined"
          @change="change(option, ($event.target as HTMLInputElement).checked)"
        />
        <span
          ><slot name="option" :option="option">{{ option }}</slot></span
        >
      </label>
    </div>
    <p v-if="error" :id="`${id}-error`" class="error">{{ error }}</p>
    <slot />
  </fieldset>
</template>
