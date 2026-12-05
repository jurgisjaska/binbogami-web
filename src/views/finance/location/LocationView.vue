<script setup>
import ConfirmDialog from '@/components/ConfirmDialog.vue'
import CardHeader from '@/components/card/CardHeader.vue'
import LocationForm from '@/components/location/LocationForm.vue'
import moment from 'moment'
import { computed, inject, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'

const api = inject('financeApi')
const route = useRoute()
const router = useRouter()

const DEFAULT_LOCATION = () => ({
  name: '',
  address: '',
  description: ''
})

const locationId = computed(() => route.params.location || null)
const isEditMode = computed(() => Boolean(locationId.value))

const location = ref(DEFAULT_LOCATION())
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

const loadLocation = async (id) => {
  loading.value = true
  loadError.value = null
  submitError.value = null

  try {
    const response = await api.get(`/v1/locations/${id}`)
    const data = response.data?.data ?? response.data
    location.value = {
      ...DEFAULT_LOCATION(),
      ...data
    }
  } catch (e) {
    loadError.value = e.response?.data?.message || 'Failed to load location.'
  } finally {
    loading.value = false
  }
}

watch(
  locationId,
  (id) => {
    submitError.value = null
    loadError.value = null
    if (id) {
      loadLocation(id)
    } else {
      loading.value = false
      location.value = DEFAULT_LOCATION()
    }
  },
  { immediate: true }
)

const onSubmit = async (payload) => {
  submitting.value = true
  submitError.value = null

  try {
    if (isEditMode.value) {
      await api.put(`/v1/locations/${locationId.value}`, payload)
      await router.push({
        name: 'locations',
        state: { notice: `Location "${payload.name}" updated successfully.` }
      })
    } else {
      await api.post('/v1/locations', payload)
      await router.push({
        name: 'locations',
        state: { notice: `Location "${payload.name}" created successfully.` }
      })
    }
  } catch (e) {
    submitError.value =
      e.response?.data?.message ||
      `Failed to ${isEditMode.value ? 'update' : 'create'} location.`
  } finally {
    submitting.value = false
  }
}

const onCancel = () => {
  router.push({ name: 'locations' })
}

const onConfirmDelete = async () => {
  if (!locationId.value) return
  deleting.value = true
  submitError.value = null

  try {
    await api.delete(`/v1/locations/${locationId.value}`)
    deleteDialogOpen.value = false
    const deletedName = location.value.name || 'Location'
    await router.push({
      name: 'locations',
      state: { notice: `Location "${deletedName}" deleted successfully.` }
    })
  } catch (e) {
    deleteDialogOpen.value = false
    submitError.value = e.response?.data?.message || 'Failed to delete location.'
  } finally {
    deleting.value = false
  }
}
</script>

<template>
  <div class="location-view">
    <div class="card">
      <CardHeader
        :title="isEditMode ? 'Edit Location' : 'Create Location'"
        :subtitle="
          isEditMode
            ? 'Update location name, address, and description'
            : 'Add a new location to organize where finance entries occur'
        "
      >
        <RouterLink :to="{ name: 'locations' }" class="btn">
          <i class="fa-solid fa-arrow-left me-2" aria-hidden="true"></i> Back
        </RouterLink>
        <button
          v-if="isEditMode && !loading && !loadError"
          type="button"
          class="btn btn-outline-danger"
          :disabled="submitting || deleting"
          @click="deleteDialogOpen = true"
        >
          <i class="fa-solid fa-trash me-2" aria-hidden="true"></i> Delete
        </button>
      </CardHeader>

      <div class="card-body">
        <div v-if="loading" class="text-center py-5">
          <div class="spinner-border text-primary mb-2" role="status">
            <span class="visually-hidden">Loading location...</span>
          </div>
          <div class="text-secondary">Loading location...</div>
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
                @click="loadLocation(locationId)"
              >
                Retry
              </button>
              <RouterLink :to="{ name: 'locations' }" class="btn btn-sm btn-secondary">
                Back to Locations
              </RouterLink>
            </div>
          </div>
        </div>

        <LocationForm
          v-else
          :initial-data="location"
          :submit-label="isEditMode ? 'Save Changes' : 'Create Location'"
          :submitting="submitting"
          :error="submitError"
          @submit="onSubmit"
          @cancel="onCancel"
        />
      </div>

      <div
        v-if="isEditMode && !loading && !loadError && (location.createdAt || location.updatedAt)"
        class="card-footer text-secondary small d-flex flex-wrap gap-3"
      >
        <span v-if="location.createdAt">
          <strong>Created:</strong> {{ formatDate(location.createdAt) }}
        </span>
        <span v-if="location.updatedAt">
          <strong>Updated:</strong> {{ formatDate(location.updatedAt) }}
        </span>
      </div>
    </div>

    <ConfirmDialog
      v-model:open="deleteDialogOpen"
      title="Delete location"
      confirm-label="Delete"
      variant="danger"
      :loading="deleting"
      @confirm="onConfirmDelete"
    >
      Are you sure you want to delete <strong>{{ location.name }}</strong
      >? This action cannot be undone.
    </ConfirmDialog>
  </div>
</template>
