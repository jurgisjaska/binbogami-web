<script setup>
import EntryForm from '@/components/entry/EntryForm.vue'
import ResourceFormPage from '@/components/finance/ResourceFormPage.vue'
import { formatAmount } from '@/utils/amount.js'
import { computed, inject, ref } from 'vue'
import { RouterLink } from 'vue-router'

const DEFAULT_ENTRY = () => ({
  amount: '',
  description: '',
  book: null,
  category: null,
  location: null
})

const getEntryLabel = (entry) => entry?.description || formatAmount(entry?.amount)

const api = inject('financeApi')

const formPageRef = ref(null)
const books = ref([])
const categories = ref([])
const locations = ref([])
const optionsLoading = ref(false)
const optionsError = ref(null)

const fetchAllPages = async (endpoint, baseParams = {}) => {
  const firstResponse = await api.get(endpoint, {
    params: { ...baseParams, page: 1, limit: 100 }
  })
  const firstItems = firstResponse.data?.data || []
  const totalPages = Number(firstResponse.data?.metadata?.pages || 1)

  if (totalPages <= 1) {
    return firstItems
  }

  const remaining = await Promise.all(
    Array.from({ length: totalPages - 1 }, (_, index) =>
      api.get(endpoint, {
        params: { ...baseParams, page: index + 2, limit: 100 }
      })
    )
  )

  return [
    ...firstItems,
    ...remaining.flatMap((response) => response.data?.data || [])
  ]
}

const loadOptions = async () => {
  optionsLoading.value = true
  optionsError.value = null

  try {
    const [booksList, categoriesList, locationsList] = await Promise.all([
      fetchAllPages('/v1/books', { status: 'active' }),
      fetchAllPages('/v1/categories'),
      fetchAllPages('/v1/locations')
    ])

    books.value = booksList
    categories.value = categoriesList
    locations.value = locationsList
  } catch (e) {
    optionsError.value =
      e.response?.data?.message || 'Failed to load books, categories, and locations.'
  } finally {
    optionsLoading.value = false
  }
}

const isClosedBook = computed(() => Boolean(formPageRef.value?.item?.book?.closedAt))

loadOptions()
</script>

<template>
  <ResourceFormPage
    ref="formPageRef"
    endpoint="/v1/entries"
    route-param="entry"
    list-route-name="entries"
    singular="entry"
    plural-label="Entries"
    :default-data="DEFAULT_ENTRY"
    :item-label="getEntryLabel"
    :show-delete="!isClosedBook"
    create-title="Create Entry"
    edit-title="Edit Entry"
    create-subtitle="Record a new finance entry with book, category, and location"
    edit-subtitle="Update entry amount, book, category, location, and description"
    create-submit-label="Create Entry"
    page-class="entry-view"
  >
    <template #default="{ item, submitLabel, submitting, error, onSubmit, onCancel }">
      <EntryForm
        :initial-data="item"
        :books="books"
        :categories="categories"
        :locations="locations"
        :options-loading="optionsLoading"
        :options-error="optionsError"
        :readonly="Boolean(item?.book?.closedAt)"
        :submit-label="submitLabel"
        :submitting="submitting"
        :error="error"
        @submit="onSubmit"
        @cancel="onCancel"
        @retry-options="loadOptions"
      />
    </template>

    <template #footer-meta="{ item }">
      <span v-if="item.book?.id">
        <strong>Book:</strong>
        <RouterLink :to="{ name: 'book', params: { book: item.book.id } }" class="ms-1">
          {{ item.book.name }}
        </RouterLink>
        <span
          class="badge ms-1"
          :class="item.book.closedAt ? 'bg-secondary-lt' : 'bg-green-lt'"
        >
          {{ item.book.closedAt ? 'Closed' : 'Open' }}
        </span>
      </span>
    </template>
  </ResourceFormPage>
</template>
