<script setup>
import AlertBanner from '@/components/AlertBanner.vue'
import ConfirmDialog from '@/components/ConfirmDialog.vue'
import UserAvatar from '@/components/user/UserAvatar.vue'
import { useUserStore } from '@/stores/user.js'
import { formatDate } from '@/utils/date.js'
import {
  canDeleteUser,
  formatUserName,
  getUserRole,
  getUserStatus,
  isUserAdmin,
  normalizeUser
} from '@/utils/user.js'
import { computed, inject, onBeforeUnmount, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'

const userApi = inject('userApi')
const route = useRoute()
const router = useRouter()
const userStore = useUserStore()

const userId = computed(() => route.params.user || null)
const loadedUser = ref(null)
const loading = ref(false)
const loadError = ref(null)
const deleteError = ref(null)
const deleteDialogOpen = ref(false)
const deleting = ref(false)
const copiedId = ref(false)

let requestSequence = 0
let copyResetTimeout = null

const currentUser = computed(() => normalizeUser(userStore.get))
const isAdmin = computed(() => isUserAdmin(currentUser.value))

const loadUser = async (id = userId.value) => {
  const currentRequest = ++requestSequence
  loadError.value = null
  deleteError.value = null

  if (!id) {
    const hasCachedUser = Boolean(currentUser.value)
    if (!hasCachedUser) {
      loading.value = true
    }

    try {
      const response = await userApi.get('/v1/users/me')
      if (currentRequest !== requestSequence) return
      const freshUser = normalizeUser(response.data?.data ?? response.data)
      if (freshUser) {
        loadedUser.value = freshUser
        userStore.set(freshUser)
      }
    } catch (e) {
      if (currentRequest !== requestSequence) return
      if (!hasCachedUser) {
        loadedUser.value = null
        loadError.value = e.response?.data?.message || 'Failed to load user profile.'
      }
    } finally {
      if (currentRequest === requestSequence) {
        loading.value = false
      }
    }
    return
  }

  loading.value = true

  try {
    const response = await userApi.get(`/v1/users/${id}`)
    if (currentRequest !== requestSequence) return
    loadedUser.value = normalizeUser(response.data?.data ?? response.data)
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
    deleteError.value = null
    deleteDialogOpen.value = false
    copiedId.value = false
    loadedUser.value = null
    loadUser(id)
  },
  { immediate: true }
)

onBeforeUnmount(() => {
  if (copyResetTimeout) {
    clearTimeout(copyResetTimeout)
  }
})

const user = computed(() =>
  userId.value ? loadedUser.value : loadedUser.value || currentUser.value
)
const isOwnProfile = computed(
  () => !userId.value || Boolean(currentUser.value?.id && user.value?.id === currentUser.value.id)
)
const canDeleteProfile = computed(
  () => !isOwnProfile.value && canDeleteUser(currentUser.value, user.value)
)
const fullName = computed(() => formatUserName(user.value) || 'User Profile')
const roleInfo = computed(() => getUserRole(user.value?.role))
const statusInfo = computed(() => getUserStatus(user.value))

const onConfirmDelete = async () => {
  const target = user.value
  if (!target?.id || deleting.value) return

  deleting.value = true
  deleteError.value = null

  try {
    await userApi.delete(`/v1/users/${target.id}`)
    deleteDialogOpen.value = false

    const displayName = formatUserName(target)
    const notice = displayName
      ? `User "${displayName}" deleted successfully.`
      : 'User deleted successfully.'

    router.push({ name: 'workspace_users', state: { notice } })
  } catch (e) {
    deleteDialogOpen.value = false
    deleteError.value = e.response?.data?.message || 'Failed to delete user.'
  } finally {
    deleting.value = false
  }
}

const copyUserId = async () => {
  const id = user.value?.id
  if (!id || !navigator?.clipboard?.writeText) return

  try {
    await navigator.clipboard.writeText(id)
    copiedId.value = true
    if (copyResetTimeout) {
      clearTimeout(copyResetTimeout)
    }
    copyResetTimeout = setTimeout(() => {
      copiedId.value = false
    }, 2000)
  } catch {
    copiedId.value = false
  }
}
</script>

<template>
  <div class="profile-view">
    <div class="page-header d-print-none">
      <div class="container-xl">
        <div v-if="user && !loading && !loadError" class="row g-3 align-items-center">
          <div class="col-auto">
            <UserAvatar :user="user" size="xl" />
          </div>
          <div class="col">
            <div class="d-flex flex-wrap align-items-center gap-2">
              <h1 class="fw-bold m-0">{{ fullName }}</h1>
              <span class="badge" :class="roleInfo.badgeClass">{{ roleInfo.label }}</span>
              <span class="badge" :class="statusInfo.badgeClass">{{ statusInfo.label }}</span>
            </div>
            <div v-if="user.position" class="text-secondary mt-1">{{ user.position }}</div>
          </div>
          <div class="col-auto ms-auto">
            <div class="btn-list">
              <template v-if="isOwnProfile">
                <RouterLink :to="{ name: 'users_settings' }" class="btn btn-primary">
                  <i class="ti ti-pencil icon" aria-hidden="true"></i>
                  Edit Profile
                </RouterLink>
              </template>
              <template v-else>
                <a v-if="user.email" :href="`mailto:${user.email}`" class="btn">
                  <i class="ti ti-mail icon" aria-hidden="true"></i>
                  Email
                </a>
                <RouterLink v-if="isAdmin" :to="{ name: 'workspace_users' }" class="btn">
                  <i class="ti ti-users icon" aria-hidden="true"></i>
                  Workspace Users
                </RouterLink>
                <button
                  v-if="canDeleteProfile"
                  type="button"
                  class="btn btn-outline-danger"
                  @click="deleteDialogOpen = true"
                >
                  <i class="ti ti-trash icon" aria-hidden="true"></i>
                  Delete User
                </button>
              </template>
            </div>
          </div>
        </div>

        <div v-else class="row g-2 align-items-center">
          <div class="col">
            <h1 class="page-title">User Profile</h1>
          </div>
        </div>
      </div>
    </div>

    <div class="page-body">
      <div class="container-xl">
        <AlertBanner
          v-if="deleteError"
          variant="danger"
          :message="deleteError"
          dismissible
          dismiss-label="Dismiss error"
          @dismiss="deleteError = null"
        />

        <div v-if="loading" class="card">
          <div class="card-body text-center py-5">
            <div class="spinner-border text-primary mb-2" role="status">
              <span class="visually-hidden">Loading profile...</span>
            </div>
            <div class="text-secondary">Loading profile...</div>
          </div>
        </div>

        <div v-else-if="loadError" class="alert alert-danger" role="alert">
          <div class="d-flex align-items-center justify-content-between flex-wrap gap-2">
            <div>
              <i class="fa-solid fa-circle-exclamation me-2" aria-hidden="true"></i>
              {{ loadError }}
            </div>
            <div class="btn-list">
              <button type="button" class="btn btn-sm btn-outline-danger" @click="loadUser(userId)">
                Reload
              </button>
              <RouterLink
                v-if="isAdmin"
                :to="{ name: 'workspace_users' }"
                class="btn btn-sm btn-secondary"
              >
                Workspace Users
              </RouterLink>
            </div>
          </div>
        </div>

        <div v-else-if="user" class="card">
          <div class="card-header">
            <h2 class="card-title">Account Details</h2>
          </div>
          <div class="card-body">
            <div class="datagrid">
              <div class="datagrid-item">
                <div class="datagrid-title">Email</div>
                <div class="datagrid-content">
                  <a v-if="user.email" :href="`mailto:${user.email}`" class="text-reset text-break">
                    {{ user.email }}
                  </a>
                  <span v-else>—</span>
                </div>
              </div>

              <div class="datagrid-item">
                <div class="datagrid-title">Position</div>
                <div class="datagrid-content">{{ user.position || 'Not specified' }}</div>
              </div>

              <div class="datagrid-item">
                <div class="datagrid-title">Joined</div>
                <div class="datagrid-content">{{ formatDate(user.createdAt) }}</div>
              </div>

              <div class="datagrid-item">
                <div class="datagrid-title">Confirmed</div>
                <div class="datagrid-content">
                  {{ user.confirmedAt ? formatDate(user.confirmedAt) : 'Pending' }}
                </div>
              </div>

              <div class="datagrid-item">
                <div class="datagrid-title">Last Updated</div>
                <div class="datagrid-content">{{ formatDate(user.updatedAt) }}</div>
              </div>

              <div v-if="user.id" class="datagrid-item">
                <div class="datagrid-title">User ID</div>
                <div class="datagrid-content d-flex align-items-center gap-2">
                  <code class="text-break">{{ user.id }}</code>
                  <button
                    type="button"
                    class="btn btn-sm btn-icon flex-shrink-0"
                    :aria-label="copiedId ? 'User ID copied' : 'Copy user ID'"
                    @click="copyUserId"
                  >
                    <i
                      class="icon"
                      :class="copiedId ? 'ti ti-check text-success' : 'ti ti-copy'"
                      aria-hidden="true"
                    ></i>
                  </button>
                  <span class="visually-hidden" role="status" aria-live="polite">
                    {{ copiedId ? 'User ID copied to clipboard.' : '' }}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <ConfirmDialog
      v-model:open="deleteDialogOpen"
      title="Delete user"
      confirm-label="Delete"
      variant="danger"
      :loading="deleting"
      @confirm="onConfirmDelete"
    >
      Are you sure you want to delete
      <strong>{{ fullName }}</strong>
      <template v-if="user?.email"> ({{ user.email }})</template>? They will immediately lose access
      to the workspace.
    </ConfirmDialog>
  </div>
</template>
