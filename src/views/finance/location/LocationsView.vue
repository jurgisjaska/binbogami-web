<script setup>
import ResourceListPage from '@/components/finance/ResourceListPage.vue'
import { formatUserName } from '@/utils/user.js'

const COLUMNS = [
  { key: 'name', label: 'Name' },
  { key: 'address', label: 'Address' },
  { key: 'description', label: 'Description' },
  { key: 'createdBy', label: 'Author', sortable: false },
  { key: 'createdAt', label: 'Created At', sortKey: 'created_at' }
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
    page-class="locations-page"
    card-class="locations"
  >
    <template #address="{ value }">
      <span class="text-secondary d-inline-block text-truncate location-address" :title="value">
        {{ value || '—' }}
      </span>
    </template>
    <template #description="{ value }">
      <span class="text-secondary d-inline-block text-truncate location-description" :title="value">
        {{ value || '—' }}
      </span>
    </template>
  </ResourceListPage>
</template>

<style scoped>
.location-address {
  max-width: 18rem;
}

.location-description {
  max-width: 22rem;
}
</style>
