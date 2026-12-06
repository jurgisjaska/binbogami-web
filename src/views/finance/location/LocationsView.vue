<script setup>
import ResourceListPage from '@/components/finance/ResourceListPage.vue'
import { formatUserName } from '@/utils/user.js'

const COLUMNS = [
  { key: 'name', label: 'Name', width: '22%' },
  { key: 'address', label: 'Address' },
  { key: 'description', label: 'Description' },
  { key: 'createdBy', label: 'Author', sortable: false, width: '9rem' },
  { key: 'createdAt', label: 'Created At', sortKey: 'created_at', width: '9.5rem' }
]

const EXPORT_COLUMNS = [
  { key: 'id', label: 'ID' },
  { key: 'name', label: 'Name' },
  { key: 'address', label: 'Address' },
  { key: 'description', label: 'Description' },
  { key: 'createdBy', label: 'Author', format: (value) => formatUserName(value) },
  { key: 'createdAt', label: 'Created At' }
]
</script>

<template>
  <ResourceListPage
    endpoint="/v1/locations"
    title="Locations"
    singular="location"
    plural="locations"
    create-label="Create Location"
    create-route-name="location_create"
    edit-route-name="location"
    edit-route-param="location"
    :columns="COLUMNS"
    :export-columns="EXPORT_COLUMNS"
    export-filename="locations"
    fixed-layout
    table-min-width="960px"
    page-class="locations-page"
    card-class="locations"
  >
    <template #address="{ value }">
      <span class="text-secondary d-block text-truncate" :title="value || undefined">
        {{ value || '—' }}
      </span>
    </template>
    <template #description="{ value }">
      <span class="text-secondary d-block text-truncate" :title="value || undefined">
        {{ value || '—' }}
      </span>
    </template>
  </ResourceListPage>
</template>
