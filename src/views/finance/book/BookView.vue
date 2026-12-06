<script setup>
import ConfirmDialog from '@/components/ConfirmDialog.vue'
import BookForm from '@/components/book/BookForm.vue'
import ResourceFormPage from '@/components/finance/ResourceFormPage.vue'
import { formatDate } from '@/utils/date.js'
import { inject, ref } from 'vue'
import { useRouter } from 'vue-router'

const DEFAULT_BOOK = () => ({
  name: '',
  description: '',
  closedAt: null
})

const api = inject('financeApi')
const router = useRouter()

const formPageRef = ref(null)
const closeDialogOpen = ref(false)
const closing = ref(false)
const closeError = ref(null)

const onConfirmClose = async () => {
  const currentItem = formPageRef.value?.item
  const currentId = formPageRef.value?.itemId
  if (!currentId) return

  closing.value = true
  closeError.value = null

  try {
    await api.post(`/v1/books/${currentId}/close`)
    closeDialogOpen.value = false
    const bookName = currentItem?.name || 'Book'
    await router.push({
      name: 'books',
      state: { notice: `Book "${bookName}" closed successfully.` }
    })
  } catch (e) {
    closeDialogOpen.value = false
    closeError.value = e.response?.data?.message || 'Failed to close book.'
  } finally {
    closing.value = false
  }
}
</script>

<template>
  <div class="book-view">
    <ResourceFormPage
      ref="formPageRef"
      endpoint="/v1/books"
      route-param="book"
      list-route-name="books"
      singular="book"
      plural-label="Books"
      :default-data="DEFAULT_BOOK"
      create-title="Create Book"
      edit-title="Edit Book"
      create-subtitle="Add a new accounting book to organize your finance entries"
      edit-subtitle="Update book name and description"
      create-submit-label="Create Book"
    >
    <template #header-actions="{ item, isEditMode, loading, loadError, submitting, deleting }">
      <button
        v-if="isEditMode && !loading && !loadError && !item.closedAt"
        type="button"
        class="btn btn-outline-warning"
        :disabled="submitting || deleting || closing"
        @click="closeDialogOpen = true"
      >
        <i class="fa-solid fa-box-archive me-2" aria-hidden="true"></i> Close Book
      </button>
    </template>

    <template #default="{ item, submitLabel, submitting, error, onSubmit, onCancel }">
      <BookForm
        :initial-data="item"
        :submit-label="submitLabel"
        :submitting="submitting || closing"
        :error="closeError || error"
        @submit="onSubmit"
        @cancel="onCancel"
      />
    </template>

    <template #footer-meta="{ item }">
      <span>
        <strong>Status:</strong>
        <span class="badge ms-1" :class="item.closedAt ? 'bg-secondary-lt' : 'bg-green-lt'">
          {{ item.closedAt ? 'Closed' : 'Open' }}
        </span>
      </span>
      <span v-if="item.closedAt">
        <strong>Closed:</strong> {{ formatDate(item.closedAt) }}
      </span>
    </template>
  </ResourceFormPage>

  <ConfirmDialog
    v-model:open="closeDialogOpen"
    title="Close book"
    confirm-label="Close Book"
    variant="warning"
    :loading="closing"
    @confirm="onConfirmClose"
  >
    Are you sure you want to close <strong>{{ formPageRef?.item?.name }}</strong>? Closed books are
    moved to the Closed tab and cannot be reopened.
  </ConfirmDialog>
  </div>
</template>
