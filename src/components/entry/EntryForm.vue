<script setup>
import AlertBanner from '@/components/AlertBanner.vue'
import CategoryIconButton from '@/components/category/CategoryIconButton.vue'
import FormActions from '@/components/forms/FormActions.vue'
import { computed, reactive, ref, useId, watch } from 'vue'

const AMOUNT_PATTERN = /^-?\d+(\.\d+)?$/

const props = defineProps({
  initialData: {
    type: Object,
    default: () => ({
      amount: '',
      description: '',
      book: null,
      category: null,
      location: null
    })
  },
  books: {
    type: Array,
    default: () => []
  },
  categories: {
    type: Array,
    default: () => []
  },
  locations: {
    type: Array,
    default: () => []
  },
  optionsLoading: {
    type: Boolean,
    default: false
  },
  optionsError: {
    type: String,
    default: null
  },
  readonly: {
    type: Boolean,
    default: false
  },
  submitLabel: {
    type: String,
    default: 'Save Entry'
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

const emit = defineEmits(['submit', 'cancel', 'retry-options'])

const formRef = ref(null)
const amountInputRef = ref(null)
const bookSelectRef = ref(null)
const categorySelectRef = ref(null)
const locationSelectRef = ref(null)

const idPrefix = useId()
const ids = {
  amount: `${idPrefix}-amount`,
  amountHint: `${idPrefix}-amount-hint`,
  amountError: `${idPrefix}-amount-error`,
  book: `${idPrefix}-book`,
  bookError: `${idPrefix}-book-error`,
  category: `${idPrefix}-category`,
  categoryError: `${idPrefix}-category-error`,
  location: `${idPrefix}-location`,
  locationHint: `${idPrefix}-location-hint`,
  locationError: `${idPrefix}-location-error`,
  description: `${idPrefix}-description`
}

const form = reactive({
  amount: '',
  bookId: '',
  categoryId: '',
  locationId: '',
  description: ''
})

const touched = reactive({
  amount: false,
  bookId: false,
  categoryId: false,
  locationId: false
})

const submitted = ref(false)

const applyInitialData = (data) => {
  form.amount =
    data?.amount !== null && data?.amount !== undefined && data?.amount !== ''
      ? String(data.amount)
      : ''
  form.bookId = data?.book?.id ?? data?.bookId ?? ''
  form.categoryId = data?.category?.id ?? data?.categoryId ?? ''
  form.locationId = data?.location?.id ?? data?.locationId ?? ''
  form.description = data?.description ?? ''

  touched.amount = false
  touched.bookId = false
  touched.categoryId = false
  touched.locationId = false
  submitted.value = false
}

watch(
  () => props.initialData,
  (data) => {
    applyInitialData(data)
  },
  { immediate: true, deep: true }
)

const bookOptions = computed(() => {
  const current = props.initialData?.book
  if (current?.id && !props.books.some((book) => book.id === current.id)) {
    return [current, ...props.books]
  }
  return props.books
})

const categoryOptions = computed(() => {
  const current = props.initialData?.category
  if (current?.id && !props.categories.some((category) => category.id === current.id)) {
    return [current, ...props.categories]
  }
  return props.categories
})

const locationOptions = computed(() => {
  const current = props.initialData?.location
  if (current?.id && !props.locations.some((location) => location.id === current.id)) {
    return [current, ...props.locations]
  }
  return props.locations
})

const selectedCategory = computed(
  () => categoryOptions.value.find((category) => category.id === form.categoryId) || null
)

const selectedLocation = computed(
  () => locationOptions.value.find((location) => location.id === form.locationId) || null
)

const normalizedAmount = computed(() => form.amount.trim())
const parsedAmount = computed(() => {
  if (!AMOUNT_PATTERN.test(normalizedAmount.value)) return Number.NaN
  return Number(normalizedAmount.value)
})

const isAmountValid = computed(
  () =>
    normalizedAmount.value.length > 0 &&
    Number.isFinite(parsedAmount.value) &&
    parsedAmount.value !== 0
)
const isBookValid = computed(() => Boolean(form.bookId))
const isCategoryValid = computed(() => Boolean(form.categoryId))
const isLocationValid = computed(() => Boolean(form.locationId))

const showAmountError = computed(() => (touched.amount || submitted.value) && !isAmountValid.value)
const showBookError = computed(() => (touched.bookId || submitted.value) && !isBookValid.value)
const showCategoryError = computed(
  () => (touched.categoryId || submitted.value) && !isCategoryValid.value
)
const showLocationError = computed(
  () => (touched.locationId || submitted.value) && !isLocationValid.value
)

const amountErrorMessage = computed(() => {
  if (normalizedAmount.value.length === 0) {
    return 'Amount is required.'
  }
  if (!Number.isFinite(parsedAmount.value)) {
    return 'Enter a valid numeric amount (e.g. 125.50 or -42.10).'
  }
  return 'Amount cannot be zero.'
})

const controlsDisabled = computed(() => props.readonly || props.optionsLoading)

const onSubmit = () => {
  if (props.readonly || props.optionsLoading) return

  submitted.value = true
  touched.amount = true
  touched.bookId = true
  touched.categoryId = true
  touched.locationId = true

  if (!isAmountValid.value) {
    amountInputRef.value?.focus()
    return
  }

  if (!isBookValid.value) {
    bookSelectRef.value?.focus()
    return
  }

  if (!isCategoryValid.value) {
    categorySelectRef.value?.focus()
    return
  }

  if (!isLocationValid.value) {
    locationSelectRef.value?.focus()
    return
  }

  const trimmedDescription = form.description.trim()

  emit('submit', {
    bookId: form.bookId,
    categoryId: form.categoryId,
    locationId: form.locationId,
    amount: parsedAmount.value,
    description: trimmedDescription || null
  })
}
</script>

<template>
  <form ref="formRef" class="entry-form" novalidate @submit.prevent="onSubmit">
    <AlertBanner
      v-if="readonly"
      variant="warning"
      message="This entry belongs to a closed book and cannot be edited or deleted."
    />

    <AlertBanner v-if="error" variant="danger" :message="error" />

    <div v-if="optionsError" class="alert alert-danger" role="alert">
      <div class="d-flex align-items-center justify-content-between flex-wrap gap-2">
        <div>
          <i class="fa-solid fa-circle-exclamation me-2" aria-hidden="true"></i>
          {{ optionsError }}
        </div>
        <button
          type="button"
          class="btn btn-sm btn-outline-danger"
          @click="emit('retry-options')"
        >
          Retry
        </button>
      </div>
    </div>

    <div class="mb-3">
      <label :for="ids.amount" class="form-label required">Amount</label>
      <input
        :id="ids.amount"
        ref="amountInputRef"
        v-model="form.amount"
        name="amount"
        type="text"
        inputmode="decimal"
        class="form-control entry-amount-input"
        :class="{ 'is-invalid': showAmountError }"
        placeholder="e.g. 125.50 or -42.10"
        required
        autocomplete="off"
        autocorrect="off"
        autocapitalize="none"
        spellcheck="false"
        :disabled="controlsDisabled"
        :aria-invalid="showAmountError ? 'true' : 'false'"
        :aria-describedby="showAmountError ? `${ids.amountHint} ${ids.amountError}` : ids.amountHint"
        @blur="touched.amount = true"
      />
      <div :id="ids.amountHint" class="form-hint">
        Enter a positive or negative non-zero amount (use a dot for decimals).
      </div>
      <div v-if="showAmountError" :id="ids.amountError" class="invalid-feedback d-block">
        <i class="fa-solid fa-circle-exclamation me-1" aria-hidden="true"></i>
        {{ amountErrorMessage }}
      </div>
    </div>

    <div class="mb-3">
      <label :for="ids.book" class="form-label required">Book</label>
      <select
        :id="ids.book"
        ref="bookSelectRef"
        v-model="form.bookId"
        name="bookId"
        class="form-select"
        :class="{ 'is-invalid': showBookError }"
        required
        :disabled="controlsDisabled"
        :aria-invalid="showBookError ? 'true' : 'false'"
        :aria-describedby="showBookError ? ids.bookError : undefined"
        @change="touched.bookId = true"
        @blur="touched.bookId = true"
      >
        <option value="" disabled>
          {{ optionsLoading ? 'Loading books...' : 'Select a book...' }}
        </option>
        <option v-for="book in bookOptions" :key="book.id" :value="book.id">
          {{ book.name }}{{ book.closedAt ? ' (Closed)' : '' }}
        </option>
      </select>
      <div v-if="showBookError" :id="ids.bookError" class="invalid-feedback d-block">
        <i class="fa-solid fa-circle-exclamation me-1" aria-hidden="true"></i>
        Book is required.
      </div>
    </div>

    <div class="mb-3">
      <label :for="ids.category" class="form-label required">Category</label>
      <div class="d-flex align-items-center gap-2">
        <CategoryIconButton
          v-if="selectedCategory"
          :category="selectedCategory"
          preview
          class="flex-shrink-0"
          aria-hidden="true"
        />
        <select
          :id="ids.category"
          ref="categorySelectRef"
          v-model="form.categoryId"
          name="categoryId"
          class="form-select"
          :class="{ 'is-invalid': showCategoryError }"
          required
          :disabled="controlsDisabled"
          :aria-invalid="showCategoryError ? 'true' : 'false'"
          :aria-describedby="showCategoryError ? ids.categoryError : undefined"
          @change="touched.categoryId = true"
          @blur="touched.categoryId = true"
        >
          <option value="" disabled>
            {{ optionsLoading ? 'Loading categories...' : 'Select a category...' }}
          </option>
          <option v-for="category in categoryOptions" :key="category.id" :value="category.id">
            {{ category.name }}
          </option>
        </select>
      </div>
      <div v-if="showCategoryError" :id="ids.categoryError" class="invalid-feedback d-block">
        <i class="fa-solid fa-circle-exclamation me-1" aria-hidden="true"></i>
        Category is required.
      </div>
    </div>

    <div class="mb-3">
      <label :for="ids.location" class="form-label required">Location</label>
      <select
        :id="ids.location"
        ref="locationSelectRef"
        v-model="form.locationId"
        name="locationId"
        class="form-select"
        :class="{ 'is-invalid': showLocationError }"
        required
        :disabled="controlsDisabled"
        :aria-invalid="showLocationError ? 'true' : 'false'"
        :aria-describedby="
          showLocationError
            ? selectedLocation?.address
              ? `${ids.locationHint} ${ids.locationError}`
              : ids.locationError
            : selectedLocation?.address
              ? ids.locationHint
              : undefined
        "
        @change="touched.locationId = true"
        @blur="touched.locationId = true"
      >
        <option value="" disabled>
          {{ optionsLoading ? 'Loading locations...' : 'Select a location...' }}
        </option>
        <option v-for="location in locationOptions" :key="location.id" :value="location.id">
          {{ location.name }}
        </option>
      </select>
      <div v-if="selectedLocation?.address" :id="ids.locationHint" class="form-hint">
        {{ selectedLocation.address }}
      </div>
      <div v-if="showLocationError" :id="ids.locationError" class="invalid-feedback d-block">
        <i class="fa-solid fa-circle-exclamation me-1" aria-hidden="true"></i>
        Location is required.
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
        placeholder="Optional note about this entry"
        :disabled="controlsDisabled"
      ></textarea>
    </div>

    <div v-if="readonly" class="d-flex justify-content-end gap-2 pt-3 border-top">
      <button type="button" class="btn" @click="emit('cancel')">Back to Entries</button>
    </div>
    <FormActions
      v-else
      :submit-label="submitLabel"
      :submitting="submitting || optionsLoading"
      @cancel="emit('cancel')"
    />
  </form>
</template>

<style scoped>
.entry-amount-input {
  font-variant-numeric: tabular-nums;
}
</style>
