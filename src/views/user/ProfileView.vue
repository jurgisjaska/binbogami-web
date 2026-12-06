<script setup>
import CardHeader from '@/components/card/CardHeader.vue'
import ReadonlyField from '@/components/forms/ReadonlyField.vue'
import { useUserStore } from '@/stores/user.js'
import { formatDate } from '@/utils/date.js'
import { formatUserName } from '@/utils/user.js'
import { computed, inject, ref, watch } from 'vue'
import { useRoute } from 'vue-router'

const userApi = inject('userApi')
const route = useRoute()
const userStore = useUserStore()

const userId = computed(() => route.params.user || null)
const loadedUser = ref(null)
const loading = ref(false)
const loadError = ref(null)

let requestSequence = 0

const loadUser = async (id = userId.value) => {
  if (!id) return
  const currentRequest = ++requestSequence
  loading.value = true
  loadError.value = null

  try {
    const response = await userApi.get(`/v1/users/${id}`)
    if (currentRequest !== requestSequence) return
    loadedUser.value = response.data?.data ?? response.data
  } catch (e) {
    if (currentRequest !== requestSequence) return
    loadedUser.value = null
    loadError.value = e.response?.data?.message || 'Failed to load user profile.'
  } finally {
    if (currentRequest === requestSequence) {
      loading.value = false
    }
  }
}

watch(
  userId,
  (id) => {
    requestSequence += 1
    loadError.value = null
    if (id) {
      loadedUser.value = null
      loadUser(id)
    } else {
      loading.value = false
      loadedUser.value = null
    }
  },
  { immediate: true }
)

const user = computed(() => (userId.value ? loadedUser.value : userStore.get))
const fullName = computed(() => formatUserName(user.value) || 'User Profile')
const subtitle = computed(() => user.value?.position || user.value?.email || '')
</script>

<template>
  <div class="profile-view">
    <div class="card">
      <CardHeader :title="fullName" :subtitle="subtitle" />

      <div class="card-body">
        <div v-if="loading" class="text-center py-5">
          <div class="spinner-border text-primary mb-2" role="status">
            <span class="visually-hidden">Loading profile...</span>
          </div>
          <div class="text-secondary">Loading profile...</div>
        </div>

        <div v-else-if="loadError" class="alert alert-danger mb-0" role="alert">
          <div class="d-flex align-items-center justify-content-between flex-wrap gap-2">
            <div>
              <i class="fa-solid fa-circle-exclamation me-2" aria-hidden="true"></i>
              {{ loadError }}
            </div>
            <button type="button" class="btn btn-sm btn-outline-danger" @click="loadUser(userId)">
              Retry
            </button>
          </div>
        </div>

        <div v-else-if="user" class="row">
          <div class="col-md-6">
            <ReadonlyField label="Name" :value="user.name || '—'" />
            <ReadonlyField label="Surname" :value="user.surname || '—'" />
            <ReadonlyField label="Email" :value="user.email || '—'" />
          </div>
          <div class="col-md-6">
            <ReadonlyField label="Position" :value="user.position || '—'" />
            <ReadonlyField label="Created At" :value="formatDate(user.createdAt)" />
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
