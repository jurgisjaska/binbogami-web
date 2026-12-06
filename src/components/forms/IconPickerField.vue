<script setup>
import { computed, ref, useId } from 'vue'

const DEFAULT_ICONS = [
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

const props = defineProps({
  modelValue: {
    type: String,
    default: 'fa-solid fa-tag'
  },
  label: {
    type: String,
    default: 'Icon'
  },
  name: {
    type: String,
    default: 'icon'
  },
  presets: {
    type: Array,
    default: null
  }
})

const emit = defineEmits(['update:modelValue'])

const iconSearch = ref('')

const idPrefix = useId()
const ids = {
  iconSearch: `${idPrefix}-icon-search`,
  icon: `${idPrefix}-icon`,
  iconHint: `${idPrefix}-icon-hint`
}

const activePresets = computed(() => props.presets ?? DEFAULT_ICONS)

const filteredIcons = computed(() => {
  const q = iconSearch.value.trim().toLowerCase()
  if (!q) {
    return activePresets.value
  }
  return activePresets.value.filter(
    (item) =>
      item.label.toLowerCase().includes(q) ||
      item.value.toLowerCase().includes(q) ||
      item.keywords.includes(q)
  )
})

const isIconSelected = (presetValue) => {
  const current = (props.modelValue || '').trim()
  if (!current) return false
  if (current === presetValue) return true
  const shortPreset = presetValue.replace(/^fa-solid\s+/, '')
  return current === shortPreset || `fa-solid ${current}` === presetValue
}

const selectIcon = (iconValue) => {
  emit('update:modelValue', iconValue)
}
</script>

<template>
  <fieldset class="icon-picker-field mb-4">
    <legend class="form-label fs-4 fw-medium mb-2">{{ label }}</legend>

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
          :value="modelValue"
          :name="name"
          type="text"
          class="form-control font-monospace"
          placeholder="fa-solid fa-tag or ti-tag"
          autocorrect="off"
          autocapitalize="none"
          spellcheck="false"
          :aria-describedby="ids.iconHint"
          @input="emit('update:modelValue', $event.target.value)"
        />
      </div>
    </div>
    <div :id="ids.iconHint" class="form-hint mb-2">
      Choose a preset icon below or enter any Font Awesome (<code>fa-solid fa-...</code>) or Tabler
      (<code>ti-...</code>) icon class.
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
</template>

<style scoped>
.icon-picker-field {
  border: 0;
  padding: 0;
  margin: 0;
}

.icon-picker-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(2.5rem, 1fr));
  gap: 0.5rem;
  max-height: 13rem;
  overflow-y: auto;
  padding: 0.75rem;
  border: 1px solid var(--border-color, #dce1e7);
  border-radius: var(--border-radius, 4px);
  background-color: var(--bg-surface, #ffffff);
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
