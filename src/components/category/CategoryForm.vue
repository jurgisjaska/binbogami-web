<script setup>
import CategoryIconButton from '@/components/category/CategoryIconButton.vue'
import { computed, reactive, ref, useId, watch } from 'vue'

const COLOR_PRESETS = [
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

const ICON_PRESETS = [
  { value: 'fa-solid fa-tag', label: 'Tag', keywords: 'general default label' },
  { value: 'fa-solid fa-cart-shopping', label: 'Groceries', keywords: 'shopping supermarket food' },
  { value: 'fa-solid fa-utensils', label: 'Dining', keywords: 'restaurant food eat' },
  { value: 'fa-solid fa-mug-saucer', label: 'Coffee', keywords: 'cafe drink tea' },
  { value: 'fa-solid fa-house', label: 'Housing', keywords: 'home rent mortgage' },
  { value: 'fa-solid fa-bolt', label: 'Utilities', keywords: 'electric power bill energy' },
  { value: 'fa-solid fa-droplet', label: 'Water', keywords: 'utility bill' },
  { value: 'fa-solid fa-wifi', label: 'Internet', keywords: 'wifi telecom broadband' },
  { value: 'fa-solid fa-mobile-screen', label: 'Phone', keywords: 'mobile telecom' },
  { value: 'fa-solid fa-car', label: 'Car', keywords: 'transport auto driving' },
  { value: 'fa-solid fa-gas-pump', label: 'Fuel', keywords: 'gas petrol car' },
  { value: 'fa-solid fa-bus', label: 'Transit', keywords: 'public transport bus train' },
  { value: 'fa-solid fa-plane', label: 'Travel', keywords: 'flight vacation trip' },
  { value: 'fa-solid fa-heart-pulse', label: 'Health', keywords: 'medical doctor fitness' },
  { value: 'fa-solid fa-pills', label: 'Pharmacy', keywords: 'medicine health drugstore' },
  { value: 'fa-solid fa-dumbbell', label: 'Fitness', keywords: 'gym sport workout' },
  { value: 'fa-solid fa-bag-shopping', label: 'Shopping', keywords: 'retail store goods' },
  { value: 'fa-solid fa-shirt', label: 'Clothing', keywords: 'apparel fashion shoes' },
  { value: 'fa-solid fa-film', label: 'Entertainment', keywords: 'movies cinema streaming' },
  { value: 'fa-solid fa-gamepad', label: 'Gaming', keywords: 'games console fun' },
  { value: 'fa-solid fa-music', label: 'Music', keywords: 'concerts audio spotify' },
  { value: 'fa-solid fa-book', label: 'Books', keywords: 'reading library study' },
  { value: 'fa-solid fa-graduation-cap', label: 'Education', keywords: 'school tuition course' },
  { value: 'fa-solid fa-briefcase', label: 'Salary', keywords: 'work income business job' },
  { value: 'fa-solid fa-piggy-bank', label: 'Savings', keywords: 'reserve emergency fund' },
  { value: 'fa-solid fa-chart-line', label: 'Investments', keywords: 'stocks crypto portfolio' },
  { value: 'fa-solid fa-wallet', label: 'Wallet', keywords: 'cash spending budget' },
  { value: 'fa-solid fa-credit-card', label: 'Credit Card', keywords: 'bank payment fee' },
  { value: 'fa-solid fa-money-bill-wave', label: 'Cash', keywords: 'income money transfer' },
  { value: 'fa-solid fa-coins', label: 'Dividends', keywords: 'interest coins yield' },
  { value: 'fa-solid fa-landmark', label: 'Taxes', keywords: 'bank government legal' },
  { value: 'fa-solid fa-shield-halved', label: 'Insurance', keywords: 'protection policy safety' },
  { value: 'fa-solid fa-repeat', label: 'Subscriptions', keywords: 'recurring membership' },
  { value: 'fa-solid fa-gift', label: 'Gifts', keywords: 'present charity donation' },
  { value: 'fa-solid fa-paw', label: 'Pets', keywords: 'dog cat vet animal' },
  { value: 'fa-solid fa-baby-carriage', label: 'Family', keywords: 'kids children baby' },
  { value: 'fa-solid fa-scissors', label: 'Personal Care', keywords: 'haircut beauty salon' },
  { value: 'fa-solid fa-laptop', label: 'Tech', keywords: 'computer electronics gadget' },
  { value: 'fa-solid fa-wrench', label: 'Maintenance', keywords: 'repair tools home' },
  { value: 'fa-solid fa-tree', label: 'Outdoor', keywords: 'garden nature park' }
]

const HEX_COLOR_PATTERN = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/

const props = defineProps({
  initialData: {
    type: Object,
    default: () => ({
      name: '',
      description: '',
      color: '#206bc4',
      icon: 'fa-solid fa-tag'
    })
  },
  submitLabel: {
    type: String,
    default: 'Save Category'
  },
  submitting: {
    type: Boolean,
    default: false
  },
  error: {
    type: String,
    default: null
  }
})

const emit = defineEmits(['submit', 'cancel'])

const formRef = ref(null)
const nameInputRef = ref(null)
const colorInputRef = ref(null)

const idPrefix = useId()
const ids = {
  name: `${idPrefix}-name`,
  nameError: `${idPrefix}-name-error`,
  description: `${idPrefix}-description`,
  color: `${idPrefix}-color`,
  colorNative: `${idPrefix}-color-native`,
  colorHint: `${idPrefix}-color-hint`,
  colorError: `${idPrefix}-color-error`,
  iconSearch: `${idPrefix}-icon-search`,
  icon: `${idPrefix}-icon`,
  iconHint: `${idPrefix}-icon-hint`
}

const form = reactive({
  name: '',
  description: '',
  color: '#206bc4',
  icon: 'fa-solid fa-tag'
})

const touched = reactive({
  name: false,
  color: false
})

const submitted = ref(false)
const iconSearch = ref('')

const applyInitialData = (data) => {
  form.name = data?.name ?? ''
  form.description = data?.description ?? ''
  form.color = data?.color || '#206bc4'
  form.icon = data?.icon || 'fa-solid fa-tag'
  touched.name = false
  touched.color = false
  submitted.value = false
}

watch(
  () => props.initialData,
  (data) => {
    applyInitialData(data)
  },
  { immediate: true, deep: true }
)

const isNameValid = computed(() => form.name.trim().length > 0 && form.name.trim().length <= 100)
const isColorValid = computed(() => !form.color || HEX_COLOR_PATTERN.test(form.color.trim()))

const showNameError = computed(() => (touched.name || submitted.value) && !isNameValid.value)
const showColorError = computed(() => (touched.color || submitted.value) && !isColorValid.value)

const nameErrorMessage = computed(() => {
  if (form.name.trim().length === 0) {
    return 'Category name is required.'
  }
  return 'Category name must be 100 characters or fewer.'
})

const nativeColorValue = computed(() => {
  const value = form.color.trim()
  if (/^#[0-9a-fA-F]{6}$/.test(value)) {
    return value.toLowerCase()
  }
  if (/^#[0-9a-fA-F]{3}$/.test(value)) {
    const [, r, g, b] = value
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase()
  }
  return '#206bc4'
})

const filteredIcons = computed(() => {
  const q = iconSearch.value.trim().toLowerCase()
  if (!q) {
    return ICON_PRESETS
  }
  return ICON_PRESETS.filter(
    (item) =>
      item.label.toLowerCase().includes(q) ||
      item.value.toLowerCase().includes(q) ||
      item.keywords.includes(q)
  )
})

const isIconSelected = (presetValue) => {
  const current = form.icon.trim()
  if (!current) return false
  if (current === presetValue) return true
  const shortPreset = presetValue.replace(/^fa-solid\s+/, '')
  return current === shortPreset || `fa-solid ${current}` === presetValue
}

const selectColor = (hex) => {
  form.color = hex
  touched.color = true
}

const onNativeColorInput = (event) => {
  form.color = event.target.value
  touched.color = true
}

const selectIcon = (iconValue) => {
  form.icon = iconValue
}

const onSubmit = () => {
  submitted.value = true
  touched.name = true
  touched.color = true

  if (!isNameValid.value) {
    nameInputRef.value?.focus()
    return
  }

  if (!isColorValid.value) {
    colorInputRef.value?.focus()
    return
  }

  emit('submit', {
    name: form.name.trim(),
    description: form.description.trim(),
    color: form.color.trim() || '#206bc4',
    icon: form.icon.trim() || 'fa-solid fa-tag'
  })
}
</script>

<template>
  <form ref="formRef" class="category-form" novalidate @submit.prevent="onSubmit">
    <div v-if="error" class="alert alert-danger" role="alert">
      <div class="d-flex align-items-center">
        <i class="fa-solid fa-circle-exclamation me-2" aria-hidden="true"></i>
        <div>{{ error }}</div>
      </div>
    </div>

    <div class="category-preview card bg-body-tertiary mb-4">
      <div class="card-body py-3 d-flex align-items-center gap-3">
        <CategoryIconButton
          :name="form.name || 'Category preview'"
          :color="isColorValid ? form.color : '#206bc4'"
          :icon="form.icon"
          :preview="true"
        />
        <div class="min-w-0">
          <div class="fw-semibold text-truncate">
            {{ form.name.trim() || 'Untitled Category' }}
          </div>
          <div class="text-secondary small text-truncate">
            {{ form.description.trim() || 'Live preview of how this category appears in lists' }}
          </div>
        </div>
      </div>
    </div>

    <div class="mb-3">
      <label :for="ids.name" class="form-label required">Name</label>
      <input
        :id="ids.name"
        ref="nameInputRef"
        v-model="form.name"
        name="name"
        type="text"
        class="form-control"
        :class="{ 'is-invalid': showNameError }"
        placeholder="e.g. Groceries, Utilities, Salary"
        maxlength="100"
        required
        autocomplete="off"
        :aria-invalid="showNameError ? 'true' : 'false'"
        :aria-describedby="showNameError ? ids.nameError : undefined"
        @blur="touched.name = true"
      />
      <div v-if="showNameError" :id="ids.nameError" class="invalid-feedback d-block">
        <i class="fa-solid fa-circle-exclamation me-1" aria-hidden="true"></i>
        {{ nameErrorMessage }}
      </div>
    </div>

    <div class="mb-4">
      <label :for="ids.description" class="form-label">Description</label>
      <textarea
        :id="ids.description"
        v-model="form.description"
        name="description"
        class="form-control"
        rows="3"
        maxlength="500"
        placeholder="Optional note about what belongs in this category"
      ></textarea>
    </div>

    <fieldset class="mb-4">
      <legend class="form-label fs-4 fw-medium mb-2">Color</legend>
      <div class="d-flex flex-wrap gap-2 mb-3">
        <button
          v-for="preset in COLOR_PRESETS"
          :key="preset.hex"
          type="button"
          class="color-swatch"
          :class="{ 'is-selected': form.color.toLowerCase() === preset.hex.toLowerCase() }"
          :style="{ backgroundColor: preset.hex }"
          :title="`${preset.label} (${preset.hex})`"
          :aria-label="`Select color ${preset.label}`"
          :aria-pressed="form.color.toLowerCase() === preset.hex.toLowerCase()"
          @click="selectColor(preset.hex)"
        >
          <i
            v-if="form.color.toLowerCase() === preset.hex.toLowerCase()"
            class="fa-solid fa-check"
            aria-hidden="true"
          ></i>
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
            v-model="form.color"
            name="color"
            type="text"
            class="form-control font-monospace"
            :class="{ 'is-invalid': showColorError }"
            placeholder="#206bc4"
            pattern="^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$"
            autocorrect="off"
            autocapitalize="none"
            spellcheck="false"
            :aria-invalid="showColorError ? 'true' : 'false'"
            :aria-describedby="
              showColorError ? `${ids.colorHint} ${ids.colorError}` : ids.colorHint
            "
            @blur="touched.color = true"
          />
          <div :id="ids.colorHint" class="form-hint">Hex format, e.g. #206bc4.</div>
          <div v-if="showColorError" :id="ids.colorError" class="invalid-feedback d-block">
            <i class="fa-solid fa-circle-exclamation me-1" aria-hidden="true"></i>
            Enter a valid hex color (e.g. #206bc4 or #fff).
          </div>
        </div>
      </div>
    </fieldset>

    <fieldset class="mb-4">
      <legend class="form-label fs-4 fw-medium mb-2">Icon</legend>

      <div class="row g-2 mb-3">
        <div class="col-sm-6">
          <label :for="ids.iconSearch" class="visually-hidden">Filter curated icons</label>
          <div class="input-group input-group-flat">
            <span class="input-group-text">
              <i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i>
            </span>
            <input
              :id="ids.iconSearch"
              v-model="iconSearch"
              type="search"
              class="form-control"
              placeholder="Filter icons (e.g. food, car, bill)..."
              autocomplete="off"
            />
          </div>
        </div>
        <div class="col-sm-6">
          <label :for="ids.icon" class="visually-hidden">Icon class name</label>
          <input
            :id="ids.icon"
            v-model="form.icon"
            name="icon"
            type="text"
            class="form-control font-monospace"
            placeholder="fa-solid fa-tag or ti-tag"
            autocorrect="off"
            autocapitalize="none"
            spellcheck="false"
            :aria-describedby="ids.iconHint"
          />
        </div>
      </div>
      <div :id="ids.iconHint" class="form-hint mb-2">
        Choose a preset icon below or enter any Font Awesome (<code>fa-solid fa-...</code>) or
        Tabler (<code>ti-...</code>) icon class.
      </div>

      <div v-if="filteredIcons.length > 0" class="icon-picker-grid">
        <button
          v-for="item in filteredIcons"
          :key="item.value"
          type="button"
          class="btn icon-picker-item"
          :class="isIconSelected(item.value) ? 'btn-primary' : 'btn-outline-secondary'"
          :title="item.label"
          :aria-label="item.label"
          :aria-pressed="isIconSelected(item.value)"
          @click="selectIcon(item.value)"
        >
          <i :class="item.value" aria-hidden="true"></i>
        </button>
      </div>
      <div v-else class="text-secondary small py-2">
        No preset icons match "{{ iconSearch }}". You can still enter a custom icon class above.
      </div>
    </fieldset>

    <div class="d-flex justify-content-end gap-2 pt-3 border-top">
      <button type="button" class="btn" :disabled="submitting" @click="emit('cancel')">
        Cancel
      </button>
      <button type="submit" class="btn btn-primary" :disabled="submitting">
        <span
          v-if="submitting"
          class="spinner-border spinner-border-sm me-2"
          role="status"
          aria-hidden="true"
        ></span>
        {{ submitLabel }}
      </button>
    </div>
  </form>
</template>

<style scoped>
.category-form fieldset {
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
    0 0 0 2px var(--tblr-bg-surface, #ffffff),
    0 0 0 4px var(--tblr-primary, #206bc4);
}

.color-swatch:focus-visible {
  outline: 2px solid var(--tblr-primary, #206bc4);
  outline-offset: 2px;
}

.icon-picker-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(2.5rem, 1fr));
  gap: 0.5rem;
  max-height: 13rem;
  overflow-y: auto;
  padding: 0.75rem;
  border: 1px solid var(--tblr-border-color, #dce1e7);
  border-radius: var(--tblr-border-radius, 4px);
  background-color: var(--tblr-bg-surface, #ffffff);
}

.icon-picker-item {
  width: 2.5rem;
  height: 2.5rem;
  padding: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
</style>
