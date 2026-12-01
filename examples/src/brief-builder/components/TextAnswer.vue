<script setup lang="ts">
defineProps<{
  id: string;
  label: string;
  modelValue: string;
  error?: string | undefined;
  optional?: boolean;
  multiline?: boolean;
  hint?: string;
}>();
const emit = defineEmits<{ "update:modelValue": [value: string] }>();
</script>
<template>
  <div class="field text-answer">
    <label :for="id"
      >{{ label }}
      <span v-if="optional" class="optional">(optional)</span></label
    >
    <p v-if="hint" :id="`${id}-hint`" class="answer-hint">{{ hint }}</p>
    <textarea
      v-if="multiline"
      :id="id"
      :value="modelValue"
      :required="!optional"
      rows="3"
      maxlength="1000"
      :aria-invalid="error ? 'true' : undefined"
      :aria-describedby="
        [hint ? `${id}-hint` : '', error ? `${id}-error` : '']
          .filter(Boolean)
          .join(' ') || undefined
      "
      @input="
        emit('update:modelValue', ($event.target as HTMLTextAreaElement).value)
      "
    />
    <input
      v-else
      :id="id"
      type="text"
      :value="modelValue"
      :required="!optional"
      maxlength="1000"
      :aria-invalid="error ? 'true' : undefined"
      :aria-describedby="
        [hint ? `${id}-hint` : '', error ? `${id}-error` : '']
          .filter(Boolean)
          .join(' ') || undefined
      "
      @input="
        emit('update:modelValue', ($event.target as HTMLInputElement).value)
      "
    />
    <p v-if="error" :id="`${id}-error`" class="error">{{ error }}</p>
  </div>
</template>
