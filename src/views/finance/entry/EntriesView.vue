<script setup>
import CategoryIconButton from '@/components/category/CategoryIconButton.vue'
import ResourceListPage from '@/components/finance/ResourceListPage.vue'
import { formatAmount } from '@/utils/amount.js'
import { formatUserName } from '@/utils/user.js'
import { RouterLink } from 'vue-router'

const COLUMNS = [
  { key: 'description', label: 'Description' },
  {
    key: 'amount',
    label: 'Amount',
    align: 'end',
    headerClass: 'text-end',
    cellClass: 'text-end',
    width: '6.25rem'
  },
  { key: 'book', label: 'Book', sortable: false, width: '8.5%' },
  { key: 'category', label: 'Category', sortable: false, width: '15.5%' },
  { key: 'location', label: 'Location', sortable: false, width: '13%' },
  { key: 'createdBy', label: 'Author', sortable: false, width: '8.75rem' },
  { key: 'createdAt', label: 'Created At', sortKey: 'created_at', width: '9.25rem' }
]

const EXPORT_COLUMNS = [
  { key: 'id', label: 'ID' },
  { key: 'description', label: 'Description' },
  { key: 'amount', label: 'Amount' },
  { key: 'book', label: 'Book', format: (value) => value?.name || '' },
  { key: 'category', label: 'Category', format: (value) => value?.name || '' },
  { key: 'location', label: 'Location', format: (value) => value?.name || '' },
  { key: 'createdBy', label: 'Author', format: (value) => formatUserName(value) },
  { key: 'createdAt', label: 'Created At' }
]

const getEntryLabel = (row) => row?.description || formatAmount(row?.amount)
</script>

<template>
  <ResourceListPage
    endpoint="/v1/entries"
    title="Entries"
    singular="entry"
    plural="entries"
    create-label="Create Entry"
    create-route-name="entry_create"
    edit-route-name="entry"
    edit-route-param="entry"
    :columns="COLUMNS"
    :export-columns="EXPORT_COLUMNS"
    export-filename="entries"
    :item-label="getEntryLabel"
    fixed-layout
    table-min-width="1024px"
    select-column-width="3.25rem"
    actions-column-width="6.25rem"
    page-class="entries-page"
    card-class="entries"
  >
    <template #description="{ row, value }">
      <RouterLink
        :to="{ name: 'entry', params: { entry: row.id } }"
        class="d-block text-truncate"
        :class="value ? 'text-reset fw-medium' : 'text-secondary fst-italic'"
        :title="value || undefined"
      >
        {{ value || 'No description' }}
      </RouterLink>
    </template>

    <template #amount="{ value }">
      <span class="fw-medium entry-amount">
        {{ formatAmount(value) }}
      </span>
    </template>

    <template #book="{ value }">
      <div v-if="value?.id" class="d-flex align-items-center gap-1 entry-cell-flex">
        <RouterLink
          :to="{ name: 'book', params: { book: value.id } }"
          class="text-truncate"
          :title="value.description || value.name"
        >
          {{ value.name }}
        </RouterLink>
        <span v-if="value.closedAt" class="badge bg-secondary-lt flex-shrink-0">Closed</span>
      </div>
      <span v-else-if="value?.name" class="d-block text-truncate">
        {{ value.name }}
      </span>
      <span v-else class="text-secondary">—</span>
    </template>

    <template #category="{ value }">
      <RouterLink
        v-if="value?.id"
        :to="{ name: 'category', params: { category: value.id } }"
        class="d-flex align-items-center gap-2 entry-cell-flex"
        :title="value.description || value.name"
      >
        <CategoryIconButton
          :category="value"
          preview
          class="btn-sm flex-shrink-0"
          aria-hidden="true"
        />
        <span class="text-truncate">{{ value.name }}</span>
      </RouterLink>
      <span v-else-if="value?.name" class="d-block text-truncate">
        {{ value.name }}
      </span>
      <span v-else class="text-secondary">—</span>
    </template>

    <template #location="{ value }">
      <RouterLink
        v-if="value?.id"
        :to="{ name: 'location', params: { location: value.id } }"
        class="d-block text-truncate"
        :title="value.address || value.description || value.name"
      >
        {{ value.name }}
      </RouterLink>
      <span v-else-if="value?.name" class="d-block text-truncate">
        {{ value.name }}
      </span>
      <span v-else class="text-secondary">—</span>
    </template>
  </ResourceListPage>
</template>

<style scoped>
.entries-page :deep(.entries .card-table) {
  --tblr-table-cell-padding-x: 0.5rem;
  --tblr-table-th-padding-x: 0.5rem;
}

.entry-cell-flex {
  min-width: 0;
  max-width: 100%;
}

.entry-amount {
  font-variant-numeric: tabular-nums;
}
</style>
