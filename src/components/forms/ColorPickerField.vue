<script setup>
import { computed, ref, useId } from 'vue'

const DEFAULT_PRESETS = [
  { hex: '#206bc4', label: 'Blue' },
  { hex: '#4299e1', label: 'Azure' },
  { hex: '#4263eb', label: 'Indigo' },
  { hex: '#ae3ec9', label: 'Purple' },
  { hex: '#d6336c', label: 'Pink' },
  { hex: '#d63939', label: 'Red' },
  { hex: '#f76707', label: 'Orange' },
  { hex: '#f59f00', label: 'Yellow' },
  { hex: '#74b816', label: 'Lime' },
  { hex: '#2fb344', label: 'Green' },
  { hex: '#0ca678', label: 'Teal' },
  { hex: '#17a2b8', label: 'Cyan' },
  { hex: '#626976', label: 'Slate' },
  { hex: '#1e293b', label: 'Dark' }
]

const props = defineProps({
  modelValue: {
    type: String,
    default: '#206bc4'
  },
  label: {
    type: String,
    default: 'Color'
  },
  name: {
    type: String,
    default: 'color'
  },
  presets: {
    type: Array,
    default: null
  },
  showError: {
    type: Boolean,
    default: false
  },
  errorMessage: {
    type: String,
    default: 'Enter a valid hex color (e.g. #206bc4 or #fff).'
  }
})

const emit = defineEmits(['update:modelValue', 'blur'])

const colorInputRef = ref(null)

const idPrefix = useId()
const ids = {
  color: `${idPrefix}-color`,
  colorNative: `${idPrefix}-color-native`,
  colorHint: `${idPrefix}-color-hint`,
  colorError: `${idPrefix}-color-error`
}

const nativeColorValue = computed(() => {
  const value = (props.modelValue || '').trim()
  if (/^#[0-9a-fA-F]{6}$/.test(value)) {
    return value.toLowerCase()
  }
  if (/^#[0-9a-fA-F]{3}$/.test(value)) {
    const [, r, g, b] = value
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase()
  }
  return '#206bc4'
})

const activePresets = computed(() => props.presets ?? DEFAULT_PRESETS)

const isPresetSelected = (hex) => (props.modelValue || '').toLowerCase() === hex.toLowerCase()

const selectColor = (hex) => {
  emit('update:modelValue', hex)
  emit('blur')
}

const onNativeColorInput = (event) => {
  emit('update:modelValue', event.target.value)
  emit('blur')
}

const onHexInput = (event) => {
  emit('update:modelValue', event.target.value)
}

defineExpose({
  focus: () => colorInputRef.value?.focus()
})
</script>

<template>
  <fieldset class="color-picker-field mb-4">
    <legend class="form-label fs-4 fw-medium mb-2">{{ label }}</legend>
    <div class="d-flex flex-wrap gap-2 mb-3">
      <button
        v-for="preset in activePresets"
        :key="preset.hex"
        type="button"
        class="color-swatch"
        :class="{ 'is-selected': isPresetSelected(preset.hex) }"
        :style="{ backgroundColor: preset.hex }"
        :title="`${preset.label} (${preset.hex})`"
        :aria-label="`Select color ${preset.label}`"
        :aria-pressed="isPresetSelected(preset.hex)"
        @click="selectColor(preset.hex)"
      >
        <i v-if="isPresetSelected(preset.hex)" class="fa-solid fa-check" aria-hidden="true"></i>
      </button>
    </div>

    <div class="row g-2 align-items-start">
      <div class="col-auto">
        <label :for="ids.colorNative" class="visually-hidden">Custom color picker</label>
        <input
          :id="ids.colorNative"
          type="color"
          class="form-control form-control-color"
          :value="nativeColorValue"
          title="Pick a custom color"
          @input="onNativeColorInput"
        />
      </div>
      <div class="col col-sm-5 col-md-4">
        <label :for="ids.color" class="visually-hidden">Hex color code</label>
        <input
          :id="ids.color"
          ref="colorInputRef"
          :value="modelValue"
          :name="name"
          type="text"
          class="form-control font-monospace"
          :class="{ 'is-invalid': showError }"
          placeholder="#206bc4"
          pattern="^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$"
          autocorrect="off"
          autocapitalize="none"
          spellcheck="false"
          :aria-invalid="showError ? 'true' : 'false'"
          :aria-describedby="showError ? `${ids.colorHint} ${ids.colorError}` : ids.colorHint"
          @input="onHexInput"
          @blur="emit('blur')"
        />
        <div :id="ids.colorHint" class="form-hint">Hex format, e.g. #206bc4.</div>
        <div v-if="showError" :id="ids.colorError" class="invalid-feedback d-block">
          <i class="fa-solid fa-circle-exclamation me-1" aria-hidden="true"></i>
          {{ errorMessage }}
        </div>
      </div>
    </div>
  </fieldset>
</template>

<style scoped>
.color-picker-field {
  border: 0;
  padding: 0;
  margin: 0;
}

.color-swatch {
  width: 2rem;
  height: 2rem;
  border-radius: 0.375rem;
  border: 2px solid transparent;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: #ffffff;
  cursor: pointer;
  transition:
    transform 0.12s ease-in-out,
    box-shadow 0.12s ease-in-out;
}

.color-swatch:hover {
  transform: scale(1.08);
}

.color-swatch.is-selected {
  box-shadow:
    0 0 0 2px var(--bg-surface, #ffffff),
    0 0 0 4px var(--primary, #206bc4);
}

.color-swatch:focus-visible {
  outline: 2px solid var(--primary, #206bc4);
  outline-offset: 2px;
}
</style>
