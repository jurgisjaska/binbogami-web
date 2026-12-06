<script setup>
import ResourceFormPage from '@/components/finance/ResourceFormPage.vue'
import LocationForm from '@/components/location/LocationForm.vue'

const DEFAULT_LOCATION = () => ({
  name: '',
  address: '',
  description: ''
})
</script>

<template>
  <ResourceFormPage
    endpoint="/v1/locations"
    route-param="location"
    list-route-name="locations"
    singular="location"
    plural-label="Locations"
    :default-data="DEFAULT_LOCATION"
    create-title="Create Location"
    edit-title="Edit Location"
    create-subtitle="Add a new location to organize where finance entries occur"
    edit-subtitle="Update location name, address, and description"
    create-submit-label="Create Location"
    page-class="location-view"
  >
    <template #default="{ item, submitLabel, submitting, error, onSubmit, onCancel }">
      <LocationForm
        :initial-data="item"
        :submit-label="submitLabel"
        :submitting="submitting"
        :error="error"
        @submit="onSubmit"
        @cancel="onCancel"
      />
    </template>
  </ResourceFormPage>
</template>
