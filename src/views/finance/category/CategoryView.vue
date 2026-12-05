<script setup>
import ConfirmDialog from '@/components/ConfirmDialog.vue'
import CategoryForm from '@/components/category/CategoryForm.vue'
import moment from 'moment'
import { computed, inject, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'

const api = inject('financeApi')
const route = useRoute()
const router = useRouter()

const DEFAULT_CATEGORY = () => ({
  name: '',
  description: '',
  color: '#206bc4',
  icon: 'fa-solid fa-tag'
})

const categoryId = computed(() => route.params.category || null)
const isEditMode = computed(() => Boolean(categoryId.value))

const category = ref(DEFAULT_CATEGORY())
const loading = ref(false)
const loadError = ref(null)
const submitting = ref(false)
const submitError = ref(null)

const deleteDialogOpen = ref(false)
const deleting = ref(false)

const formatDate = (value) => {
  if (!value) return '—'
  const parsed = moment(value)
  return parsed.isValid() ? parsed.format('YYYY-MM-DD HH:mm') : value
}

const loadCategory = async (id) => {
  loading.value = true
  loadError.value = null
  submitError.value = null

  try {
    const response = await api.get(`/v1/categories/${id}`)
    const data = response.data?.data ?? response.data
    category.value = {
      ...DEFAULT_CATEGORY(),
      ...data
    }
  } catch (e) {
    loadError.value = e.response?.data?.message || 'Failed to load category.'
  } finally {
    loading.value = false
  }
}

watch(
  categoryId,
  (id) => {
    submitError.value = null
    loadError.value = null
    if (id) {
      loadCategory(id)
    } else {
      loading.value = false
      category.value = DEFAULT_CATEGORY()
    }
  },
  { immediate: true }
)

const onSubmit = async (payload) => {
  submitting.value = true
  submitError.value = null

  try {
    if (isEditMode.value) {
      await api.put(`/v1/categories/${categoryId.value}`, payload)
      await router.push({
        name: 'categories',
        state: { notice: `Category "${payload.name}" updated successfully.` }
      })
    } else {
      await api.post('/v1/categories', payload)
      await router.push({
        name: 'categories',
        state: { notice: `Category "${payload.name}" created successfully.` }
      })
    }
  } catch (e) {
    submitError.value =
      e.response?.data?.message ||
      `Failed to ${isEditMode.value ? 'update' : 'create'} category.`
  } finally {
    submitting.value = false
  }
}

const onCancel = () => {
  router.push({ name: 'categories' })
}

const onConfirmDelete = async () => {
  if (!categoryId.value) return
  deleting.value = true
  submitError.value = null

  try {
    await api.delete(`/v1/categories/${categoryId.value}`)
    deleteDialogOpen.value = false
    const deletedName = category.value.name || 'Category'
    await router.push({
      name: 'categories',
      state: { notice: `Category "${deletedName}" deleted successfully.` }
    })
  } catch (e) {
    deleteDialogOpen.value = false
    submitError.value = e.response?.data?.message || 'Failed to delete category.'
  } finally {
    deleting.value = false
  }
}
</script>

<template>
  <div class="category-view">
    <div class="mb-3">
      <RouterLink :to="{ name: 'categories' }" class="btn btn-link ps-0 text-secondary">
        <i class="fa-solid fa-arrow-left me-2" aria-hidden="true"></i> Back to Categories
      </RouterLink>
    </div>

    <div class="card">
      <div class="card-header">
        <div class="row align-items-center w-100">
          <div class="col">
            <h3 class="card-title mb-0">
              {{ isEditMode ? 'Edit Category' : 'Create Category' }}
            </h3>
            <p class="text-secondary m-0">
              {{
                isEditMode
                  ? 'Update category details, color, and icon'
                  : 'Add a new category to organize your finance entries'
              }}
            </p>
          </div>
          <div v-if="isEditMode && !loading && !loadError" class="col-auto">
            <button
              type="button"
              class="btn btn-outline-danger"
              :disabled="submitting || deleting"
              @click="deleteDialogOpen = true"
            >
              <i class="fa-solid fa-trash me-2" aria-hidden="true"></i> Delete
            </button>
          </div>
        </div>
      </div>

      <div class="card-body">
        <div v-if="loading" class="text-center py-5">
          <div class="spinner-border text-primary mb-2" role="status">
            <span class="visually-hidden">Loading category...</span>
          </div>
          <div class="text-secondary">Loading category...</div>
        </div>

        <div v-else-if="loadError" class="alert alert-danger mb-0" role="alert">
          <div class="d-flex align-items-center justify-content-between flex-wrap gap-2">
            <div>
              <i class="fa-solid fa-circle-exclamation me-2" aria-hidden="true"></i>
              {{ loadError }}
            </div>
            <div class="btn-list">
              <button
                type="button"
                class="btn btn-sm btn-outline-danger"
                @click="loadCategory(categoryId)"
              >
                Retry
              </button>
              <RouterLink :to="{ name: 'categories' }" class="btn btn-sm btn-secondary">
                Back to Categories
              </RouterLink>
            </div>
          </div>
        </div>

        <CategoryForm
          v-else
          :initial-data="category"
          :submit-label="isEditMode ? 'Save Changes' : 'Create Category'"
          :submitting="submitting"
          :error="submitError"
          @submit="onSubmit"
          @cancel="onCancel"
        />
      </div>

      <div
        v-if="isEditMode && !loading && !loadError && (category.createdAt || category.updatedAt)"
        class="card-footer text-secondary small d-flex flex-wrap gap-3"
      >
        <span v-if="category.createdAt">
          <strong>Created:</strong> {{ formatDate(category.createdAt) }}
        </span>
        <span v-if="category.updatedAt">
          <strong>Updated:</strong> {{ formatDate(category.updatedAt) }}
        </span>
      </div>
    </div>

    <ConfirmDialog
      v-model:open="deleteDialogOpen"
      title="Delete category"
      confirm-label="Delete"
      variant="danger"
      :loading="deleting"
      @confirm="onConfirmDelete"
    >
      Are you sure you want to delete <strong>{{ category.name }}</strong
      >? This action cannot be undone.
    </ConfirmDialog>
  </div>
</template>
