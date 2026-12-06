<script setup>
import CategoryIconButton from '@/components/category/CategoryIconButton.vue'
import ResourceListPage from '@/components/finance/ResourceListPage.vue'
import { formatUserName } from '@/utils/user.js'

const COLUMNS = [
  { key: 'name', label: 'Name' },
  { key: 'description', label: 'Description' },
  { key: 'createdBy', label: 'Author', sortable: false },
  { key: 'createdAt', label: 'Created At', sortKey: 'created_at' }
]

const EXPORT_COLUMNS = [
  { key: 'id', label: 'ID' },
  { key: 'name', label: 'Name' },
  { key: 'description', label: 'Description' },
  { key: 'color', label: 'Color' },
  { key: 'icon', label: 'Icon' },
  { key: 'createdBy', label: 'Author', format: (value) => formatUserName(value) },
  { key: 'createdAt', label: 'Created At' }
]
</script>

<template>
  <ResourceListPage
    endpoint="/v1/categories"
    title="Categories"
    singular="category"
    plural="categories"
    create-label="Create Category"
    create-route-name="category_create"
    edit-route-name="category"
    edit-route-param="category"
    :columns="COLUMNS"
    :export-columns="EXPORT_COLUMNS"
    export-filename="categories"
    page-class="categories-page"
    card-class="categories"
  >
    <template #prepend="{ row }">
      <td class="w-1">
        <CategoryIconButton :category="row" />
      </td>
    </template>
    <template #description="{ value }">
      <span class="text-secondary d-inline-block text-truncate category-description" :title="value">
        {{ value || '—' }}
      </span>
    </template>
  </ResourceListPage>
</template>

<style scoped>
.category-description {
  max-width: 22rem;
}
</style>
