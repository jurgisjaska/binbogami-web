<script setup>
import { computed, reactive, ref, useId, watch } from 'vue'

const NAME_MIN_LENGTH = 3
const NAME_MAX_LENGTH = 128

const props = defineProps({
  initialData: {
    type: Object,
    default: () => ({
      name: '',
      address: '',
      description: ''
    })
  },
  submitLabel: {
    type: String,
    default: 'Save Location'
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

const idPrefix = useId()
const ids = {
  name: `${idPrefix}-name`,
  nameHint: `${idPrefix}-name-hint`,
  nameError: `${idPrefix}-name-error`,
  address: `${idPrefix}-address`,
  addressHint: `${idPrefix}-address-hint`,
  description: `${idPrefix}-description`
}

const form = reactive({
  name: '',
  address: '',
  description: ''
})

const touched = reactive({
  name: false
})

const submitted = ref(false)

const applyInitialData = (data) => {
  form.name = data?.name ?? ''
  form.address = data?.address ?? ''
  form.description = data?.description ?? ''
  touched.name = false
  submitted.value = false
}

watch(
  () => props.initialData,
  (data) => {
    applyInitialData(data)
  },
  { immediate: true, deep: true }
)

const trimmedName = computed(() => form.name.trim())

const isNameValid = computed(
  () => trimmedName.value.length >= NAME_MIN_LENGTH && trimmedName.value.length <= NAME_MAX_LENGTH
)

const showNameError = computed(() => (touched.name || submitted.value) && !isNameValid.value)

const nameErrorMessage = computed(() => {
  if (trimmedName.value.length === 0) {
    return 'Location name is required.'
  }
  if (trimmedName.value.length < NAME_MIN_LENGTH) {
    return `Location name must be at least ${NAME_MIN_LENGTH} characters.`
  }
  return `Location name must be ${NAME_MAX_LENGTH} characters or fewer.`
})

const onSubmit = () => {
  submitted.value = true
  touched.name = true

  if (!isNameValid.value) {
    nameInputRef.value?.focus()
    return
  }

  const trimmedAddress = form.address.trim()
  const trimmedDescription = form.description.trim()

  emit('submit', {
    name: trimmedName.value,
    address: trimmedAddress || null,
    description: trimmedDescription || null
  })
}
</script>

<template>
  <form ref="formRef" class="location-form" novalidate @submit.prevent="onSubmit">
    <div v-if="error" class="alert alert-danger" role="alert">
      <div class="d-flex align-items-center">
        <i class="fa-solid fa-circle-exclamation me-2" aria-hidden="true"></i>
        <div>{{ error }}</div>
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
        placeholder="e.g. Cheyenne Mountain Complex, Corner Market"
        :minlength="NAME_MIN_LENGTH"
        :maxlength="NAME_MAX_LENGTH"
        required
        autocomplete="off"
        :aria-invalid="showNameError ? 'true' : 'false'"
        :aria-describedby="showNameError ? `${ids.nameHint} ${ids.nameError}` : ids.nameHint"
        @blur="touched.name = true"
      />
      <div :id="ids.nameHint" class="form-hint">
        Must be between {{ NAME_MIN_LENGTH }} and {{ NAME_MAX_LENGTH }} characters.
      </div>
      <div v-if="showNameError" :id="ids.nameError" class="invalid-feedback d-block">
        <i class="fa-solid fa-circle-exclamation me-1" aria-hidden="true"></i>
        {{ nameErrorMessage }}
      </div>
    </div>

    <div class="mb-3">
      <label :for="ids.address" class="form-label">Address</label>
      <textarea
        :id="ids.address"
        v-model="form.address"
        name="address"
        class="form-control"
        rows="2"
        maxlength="500"
        autocomplete="off"
        placeholder="e.g. 1 Norad Rd, Colorado Springs, CO 80906, USA"
        :aria-describedby="ids.addressHint"
      ></textarea>
      <div :id="ids.addressHint" class="form-hint">
        Optional street address, branch details, or coordinates.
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
        placeholder="Optional note about this location"
      ></textarea>
    </div>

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
