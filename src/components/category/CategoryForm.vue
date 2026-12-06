<script setup>
import AlertBanner from '@/components/AlertBanner.vue'
import CategoryPreviewCard from '@/components/category/CategoryPreviewCard.vue'
import ColorPickerField from '@/components/forms/ColorPickerField.vue'
import FormActions from '@/components/forms/FormActions.vue'
import IconPickerField from '@/components/forms/IconPickerField.vue'
import { computed, reactive, ref, useId, watch } from 'vue'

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
const colorFieldRef = ref(null)

const idPrefix = useId()
const ids = {
  name: `${idPrefix}-name`,
  nameError: `${idPrefix}-name-error`,
  description: `${idPrefix}-description`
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

const onSubmit = () => {
  submitted.value = true
  touched.name = true
  touched.color = true

  if (!isNameValid.value) {
    nameInputRef.value?.focus()
    return
  }

  if (!isColorValid.value) {
    colorFieldRef.value?.focus()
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
    <AlertBanner v-if="error" variant="danger" :message="error" />

    <CategoryPreviewCard
      :name="form.name"
      :description="form.description"
      :color="isColorValid ? form.color : '#206bc4'"
      :icon="form.icon"
    />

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

    <ColorPickerField
      ref="colorFieldRef"
      v-model="form.color"
      :show-error="showColorError"
      @blur="touched.color = true"
    />

    <IconPickerField v-model="form.icon" />

    <FormActions :submit-label="submitLabel" :submitting="submitting" @cancel="emit('cancel')" />
  </form>
</template>
