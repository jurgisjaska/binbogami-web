<script setup>
import ConfirmDialog from '@/components/ConfirmDialog.vue'
import CardFooter from '@/components/card/CardFooter.vue'
import CardHeader from '@/components/card/CardHeader.vue'
import CardTable from '@/components/card/CardTable.vue'
import DownloadDropdown from '@/components/card/header/DownloadDropdown.vue'
import SearchInput from '@/components/card/header/SearchInput.vue'
import TableBody from '@/components/card/table/TableBody.vue'
import TableHead from '@/components/card/table/TableHead.vue'
import CategoryIconButton from '@/components/category/CategoryIconButton.vue'
import LimitSelect from '@/components/pagination/LimitSelect.vue'
import Pagination from '@/components/pagination/Pagination.vue'
import { exportRows } from '@/utils/export.js'
import moment from 'moment'
import { computed, inject, onMounted, ref, watchEffect } from 'vue'
import { RouterLink } from 'vue-router'

const api = inject('financeApi')

const categories = ref([])
const metadata = ref({ page: 1, pages: 1, limit: 25 })
const searchQuery = ref('')
const sort = ref(null)
const order = ref(null)

const loading = ref(false)
const error = ref(null)
const notice = ref(null)

const selectedIds = ref([])
const selectAllRef = ref(null)

const deleteDialogOpen = ref(false)
const deleteMode = ref('single') // 'single' | 'bulk'
const pendingCategory = ref(null)
const deleting = ref(false)

const allSelected = computed(
  () =>
    categories.value.length > 0 &&
    categories.value.every((cat) => selectedIds.value.includes(cat.id))
)
const someSelected = computed(() => selectedIds.value.length > 0 && !allSelected.value)

watchEffect(() => {
  if (selectAllRef.value) {
    selectAllRef.value.indeterminate = someSelected.value
  }
})

const subtitle = computed(() => {
  if (typeof metadata.value.total === 'number') {
    const count = metadata.value.total
    return `${count} ${count === 1 ? 'category' : 'categories'}`
  }
  return 'List of categories'
})

const formatDate = (value) => {
  if (!value) return '—'
  const parsed = moment(value)
  return parsed.isValid() ? parsed.format('YYYY-MM-DD HH:mm') : value
}

const load = async () => {
  loading.value = true
  error.value = null
  selectedIds.value = []

  const params = {
    page: metadata.value.page || 1
  }
  if (metadata.value.limit) {
    params.limit = metadata.value.limit
  }
  if (searchQuery.value) {
    params.search = searchQuery.value
  }
  if (sort.value) {
    params.sort = sort.value
    params.order = order.value
  }

  try {
    const r = await api.get('/v1/categories', { params })
    categories.value = r.data?.data || []
    metadata.value = {
      ...metadata.value,
      ...(r.data?.metadata || {})
    }
  } catch (e) {
    error.value = e.response?.data?.message || 'Failed to load categories.'
  } finally {
    loading.value = false
  }
}

const onSearch = (q) => {
  searchQuery.value = q
  metadata.value.page = 1
  load()
}

const clearSearch = () => {
  searchQuery.value = ''
  metadata.value.page = 1
  load()
}

const EXPORT_COLUMNS = [
  { key: 'id', label: 'ID' },
  { key: 'name', label: 'Name' },
  { key: 'description', label: 'Description' },
  { key: 'color', label: 'Color' },
  { key: 'icon', label: 'Icon' },
  { key: 'createdAt', label: 'Created At' }
]

const onDownload = (format) => {
  const rowsToExport =
    selectedIds.value.length > 0
      ? categories.value.filter((cat) => selectedIds.value.includes(cat.id))
      : categories.value

  if (rowsToExport.length === 0) {
    return
  }

  exportRows(rowsToExport, EXPORT_COLUMNS, format, 'categories')
}

const onLimitChange = (l) => {
  metadata.value.limit = l
  metadata.value.page = 1
  load()
}

const onPageChange = (n) => {
  metadata.value.page = n
  load()
}

const onSort = (field) => {
  if (sort.value === field) {
    order.value = order.value === 'asc' ? 'desc' : 'asc'
  } else {
    sort.value = field
    order.value = 'asc'
  }

  metadata.value.page = 1
  load()
}

const getSortClass = (field) => (sort.value === field ? order.value : '')
const getAriaSort = (field) => {
  if (sort.value !== field) return 'none'
  return order.value === 'asc' ? 'ascending' : 'descending'
}

const onToggleSelectAll = (event) => {
  if (event.target.checked) {
    selectedIds.value = categories.value.map((cat) => cat.id)
  } else {
    selectedIds.value = []
  }
}

const onToggleSelectRow = (id, checked) => {
  if (checked) {
    if (!selectedIds.value.includes(id)) {
      selectedIds.value = [...selectedIds.value, id]
    }
  } else {
    selectedIds.value = selectedIds.value.filter((item) => item !== id)
  }
}

const requestDeleteSingle = (category) => {
  deleteMode.value = 'single'
  pendingCategory.value = category
  deleteDialogOpen.value = true
}

const requestDeleteBulk = () => {
  if (selectedIds.value.length === 0) return
  deleteMode.value = 'bulk'
  pendingCategory.value = null
  deleteDialogOpen.value = true
}

const deleteDialogTitle = computed(() =>
  deleteMode.value === 'bulk'
    ? `Delete ${selectedIds.value.length} ${selectedIds.value.length === 1 ? 'category' : 'categories'}`
    : 'Delete category'
)

const onConfirmDelete = async () => {
  deleting.value = true
  error.value = null
  notice.value = null

  try {
    if (deleteMode.value === 'single' && pendingCategory.value) {
      const target = pendingCategory.value
      await api.delete(`/v1/categories/${target.id}`)
      deleteDialogOpen.value = false
      pendingCategory.value = null

      if (categories.value.length === 1 && metadata.value.page > 1) {
        metadata.value.page -= 1
      }
      notice.value = `Category "${target.name}" deleted successfully.`
      await load()
    } else if (deleteMode.value === 'bulk') {
      const idsToDelete = [...selectedIds.value]
      const results = await Promise.allSettled(
        idsToDelete.map((id) => api.delete(`/v1/categories/${id}`))
      )
      const succeeded = results.filter((res) => res.status === 'fulfilled').length
      const failed = results.length - succeeded

      deleteDialogOpen.value = false

      if (succeeded === categories.value.length && metadata.value.page > 1) {
        metadata.value.page -= 1
      }

      if (failed === 0) {
        notice.value = `${succeeded} ${succeeded === 1 ? 'category' : 'categories'} deleted successfully.`
      } else if (succeeded > 0) {
        notice.value = `${succeeded} ${succeeded === 1 ? 'category' : 'categories'} deleted.`
        error.value = `Failed to delete ${failed} ${failed === 1 ? 'category' : 'categories'}.`
      } else {
        error.value = 'Failed to delete selected categories.'
      }

      await load()
    }
  } catch (e) {
    deleteDialogOpen.value = false
    error.value = e.response?.data?.message || 'Failed to delete category.'
  } finally {
    deleting.value = false
  }
}

const map = {
  name: 'Name',
  description: 'Description',
  createdAt: 'Created At'
}

onMounted(() => {
  const stateNotice = window.history.state?.notice
  if (stateNotice) {
    notice.value = stateNotice
    const { notice: _removed, ...restState } = window.history.state
    window.history.replaceState(restState, '')
  }
})

// Load categories on page open.
load()
</script>

<template>
  <div class="categories-page">
    <div
      v-if="notice"
      class="alert alert-success alert-dismissible"
      role="status"
      aria-live="polite"
    >
      <div class="d-flex align-items-center">
        <i class="fa-solid fa-check me-2" aria-hidden="true"></i>
        <div>{{ notice }}</div>
      </div>
      <button
        type="button"
        class="btn-close"
        aria-label="Dismiss notification"
        @click="notice = null"
      ></button>
    </div>

    <div v-if="error" class="alert alert-danger alert-dismissible" role="alert">
      <div class="d-flex align-items-center">
        <i class="fa-solid fa-circle-exclamation me-2" aria-hidden="true"></i>
        <div>{{ error }}</div>
      </div>
      <button
        type="button"
        class="btn-close"
        aria-label="Dismiss error"
        @click="error = null"
      ></button>
    </div>

    <div class="categories card">
      <CardHeader title="Categories" :subtitle="subtitle">
        <SearchInput v-model="searchQuery" @search="onSearch" />
        <DownloadDropdown
          :formats="['csv', 'json']"
          :disabled="categories.length === 0"
          @download="onDownload"
        />
        <RouterLink class="btn btn-primary" :to="{ name: 'category_create' }">
          <i class="fa fa-plus me-2" aria-hidden="true"></i> Create Category
        </RouterLink>
      </CardHeader>

      <div
        v-if="selectedIds.length > 0"
        class="bulk-actions-bar px-3 py-2 border-bottom bg-body-tertiary d-flex align-items-center justify-content-between flex-wrap gap-2"
      >
        <span class="small fw-medium">
          {{ selectedIds.length }}
          {{ selectedIds.length === 1 ? 'category' : 'categories' }} selected
        </span>
        <div class="btn-list">
          <button type="button" class="btn btn-sm" @click="selectedIds = []">
            Clear selection
          </button>
          <button type="button" class="btn btn-sm btn-danger" @click="requestDeleteBulk">
            <i class="fa-solid fa-trash me-1" aria-hidden="true"></i> Delete Selected
          </button>
        </div>
      </div>

      <CardTable>
        <TableHead>
          <template #select>
            <input
              ref="selectAllRef"
              type="checkbox"
              class="form-check-input m-0 align-middle"
              aria-label="Select all categories"
              :checked="allSelected"
              :disabled="categories.length === 0 || loading"
              @change="onToggleSelectAll"
            />
          </template>
          <th class="w-1"></th>
          <th :aria-sort="getAriaSort('name')">
            <button
              type="button"
              class="table-sort d-flex justify-content-between"
              :class="getSortClass('name')"
              @click="onSort('name')"
            >
              Name
            </button>
          </th>
          <th :aria-sort="getAriaSort('description')">
            <button
              type="button"
              class="table-sort d-flex justify-content-between"
              :class="getSortClass('description')"
              @click="onSort('description')"
            >
              Description
            </button>
          </th>
          <th :aria-sort="getAriaSort('created_at')">
            <button
              type="button"
              class="table-sort d-flex justify-content-between"
              :class="getSortClass('created_at')"
              @click="onSort('created_at')"
            >
              Created At
            </button>
          </th>
        </TableHead>
        <TableBody
          :rows="loading ? [] : categories"
          :map="map"
          :selected-ids="selectedIds"
          @toggle-select="onToggleSelectRow"
        >
          <template #empty>
            <tr>
              <td colspan="6" class="text-center py-5 text-secondary">
                <template v-if="loading">
                  <div class="spinner-border spinner-border-sm text-primary me-2" role="status">
                    <span class="visually-hidden">Loading categories...</span>
                  </div>
                  Loading categories...
                </template>
                <template v-else-if="searchQuery">
                  <div class="mb-2">No categories match "{{ searchQuery }}".</div>
                  <button type="button" class="btn btn-sm btn-outline-secondary" @click="clearSearch">
                    Clear search
                  </button>
                </template>
                <template v-else>
                  <div class="mb-2">No categories found yet.</div>
                  <RouterLink :to="{ name: 'category_create' }" class="btn btn-sm btn-primary">
                    <i class="fa fa-plus me-1" aria-hidden="true"></i> Create Category
                  </RouterLink>
                </template>
              </td>
            </tr>
          </template>
          <template #prepend="{ row }">
            <td class="w-1">
              <CategoryIconButton :category="row" />
            </td>
          </template>
          <template #name="{ row }">
            <RouterLink
              :to="{ name: 'category', params: { category: row.id } }"
              class="text-reset fw-medium"
            >
              {{ row.name }}
            </RouterLink>
          </template>
          <template #description="{ value }">
            <span class="text-secondary d-inline-block text-truncate category-description" :title="value">
              {{ value || '—' }}
            </span>
          </template>
          <template #createdAt="{ value }">
            <span class="text-secondary">{{ formatDate(value) }}</span>
          </template>
          <template #append="{ row }">
            <td class="text-end">
              <div class="btn-list flex-nowrap justify-content-end">
                <RouterLink
                  :to="{ name: 'category', params: { category: row.id } }"
                  class="btn btn-sm btn-icon btn-outline-secondary"
                  :aria-label="`Edit ${row.name}`"
                  title="Edit"
                >
                  <i class="fa-solid fa-pen-to-square" aria-hidden="true"></i>
                </RouterLink>
                <button
                  type="button"
                  class="btn btn-sm btn-icon btn-outline-danger"
                  :aria-label="`Delete ${row.name}`"
                  title="Delete"
                  @click="requestDeleteSingle(row)"
                >
                  <i class="fa-solid fa-trash" aria-hidden="true"></i>
                </button>
              </div>
            </td>
          </template>
        </TableBody>
      </CardTable>

      <CardFooter>
        <div class="col-auto d-flex align-items-center">
          <LimitSelect v-model="metadata.limit" @change="onLimitChange" />
        </div>
        <div class="col-auto">
          <Pagination
            :page="metadata.page"
            :pages="metadata.pages || 1"
            @change="onPageChange"
          />
        </div>
      </CardFooter>
    </div>

    <ConfirmDialog
      v-model:open="deleteDialogOpen"
      :title="deleteDialogTitle"
      confirm-label="Delete"
      variant="danger"
      :loading="deleting"
      @confirm="onConfirmDelete"
    >
      <template v-if="deleteMode === 'bulk'">
        Are you sure you want to delete
        <strong>
          {{ selectedIds.length }}
          {{ selectedIds.length === 1 ? 'selected category' : 'selected categories' }} </strong
        >? This action cannot be undone.
      </template>
      <template v-else>
        Are you sure you want to delete <strong>{{ pendingCategory?.name }}</strong
        >? This action cannot be undone.
      </template>
    </ConfirmDialog>
  </div>
</template>

<style scoped>
.category-description {
  max-width: 22rem;
}
</style>
