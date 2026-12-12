<script setup>
import UserAvatar from '@/components/user/UserAvatar.vue'
import { useUserStore } from '@/stores/user.js'
import { formatDate } from '@/utils/date.js'
import {
  formatUserName,
  getUserRole,
  getUserStatus,
  isUserAdmin,
  normalizeUser
} from '@/utils/user.js'
import { computed, inject, onBeforeUnmount, ref, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'

const userApi = inject('userApi')
const route = useRoute()
const userStore = useUserStore()

const userId = computed(() => route.params.user || null)
const loadedUser = ref(null)
const loading = ref(false)
const loadError = ref(null)
const copiedId = ref(false)

let requestSequence = 0
let copyResetTimeout = null

const currentUser = computed(() => normalizeUser(userStore.get))
const isAdmin = computed(() => isUserAdmin(currentUser.value))

const loadUser = async (id = userId.value) => {
  const currentRequest = ++requestSequence
  loadError.value = null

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

const user = computed(() => (userId.value ? loadedUser.value : loadedUser.value || currentUser.value))
const isOwnProfile = computed(
  () => !userId.value || Boolean(currentUser.value?.id && user.value?.id === currentUser.value.id)
)
const fullName = computed(() => formatUserName(user.value) || 'User Profile')
const roleInfo = computed(() => getUserRole(user.value?.role))
const statusInfo = computed(() => getUserStatus(user.value))

const timelineEvents = computed(() => {
  if (!user.value) return []

  const events = []

  if (user.value.updatedAt) {
    events.push({
      id: 'updated',
      icon: 'ti ti-pencil',
      iconClass: 'bg-azure-lt text-azure',
      title: 'Profile updated',
      date: formatDate(user.value.updatedAt),
      description: 'Account details were last modified.'
    })
  }

  if (user.value.confirmedAt) {
    events.push({
      id: 'confirmed',
      icon: 'ti ti-circle-check',
      iconClass: 'bg-green-lt text-green',
      title: 'Account confirmed',
      date: formatDate(user.value.confirmedAt),
      description: 'Email address verified and account activated.'
    })
  } else {
    events.push({
      id: 'pending',
      icon: 'ti ti-clock',
      iconClass: 'bg-yellow-lt text-yellow',
      title: 'Confirmation pending',
      date: 'Pending',
      description: 'This account is waiting for email verification.'
    })
  }

  events.push({
    id: 'created',
    icon: 'ti ti-user-plus',
    iconClass: 'bg-primary-lt text-primary',
    title: 'Account created',
    date: formatDate(user.value.createdAt),
    description: 'Joined the Binbogami workspace.'
  })

  return events
})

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
    <!-- BEGIN HEADER PROFILE -->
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
            <div class="list-inline list-inline-dots text-secondary mt-2 mb-0">
              <div v-if="user.email" class="list-inline-item">
                <i class="ti ti-mail icon icon-inline me-1" aria-hidden="true"></i>
                <a :href="`mailto:${user.email}`" class="text-reset">{{ user.email }}</a>
              </div>
              <div v-if="user.createdAt" class="list-inline-item">
                <i class="ti ti-calendar icon icon-inline me-1" aria-hidden="true"></i>
                Joined {{ formatDate(user.createdAt, 'MMM D, YYYY') }}
              </div>
            </div>
          </div>
          <div class="col-auto ms-auto">
            <div class="btn-list">
              <template v-if="isOwnProfile">
                <RouterLink :to="{ name: 'users_settings' }" class="btn btn-primary">
                  <i class="ti ti-settings icon" aria-hidden="true"></i>
                  Account Settings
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
    <!-- END HEADER PROFILE -->

    <!-- BEGIN PAGE BODY -->
    <div class="page-body">
      <div class="container-xl">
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
                Retry
              </button>
              <RouterLink v-if="isAdmin" :to="{ name: 'workspace_users' }" class="btn btn-sm btn-secondary">
                Workspace Users
              </RouterLink>
            </div>
          </div>
        </div>

        <div v-else-if="user" class="row g-3">
          <div class="col-lg-8">
            <div class="row row-cards">
              <div class="col-12">
                <div class="card">
                  <div class="card-header">
                    <h2 class="card-title">Profile Details</h2>
                  </div>
                  <div class="card-body">
                    <div class="datagrid">
                      <div class="datagrid-item">
                        <div class="datagrid-title">Name</div>
                        <div class="datagrid-content">{{ user.name || '—' }}</div>
                      </div>
                      <div class="datagrid-item">
                        <div class="datagrid-title">Surname</div>
                        <div class="datagrid-content">{{ user.surname || '—' }}</div>
                      </div>
                      <div class="datagrid-item">
                        <div class="datagrid-title">Email</div>
                        <div class="datagrid-content">
                          <a v-if="user.email" :href="`mailto:${user.email}`" class="text-reset">
                            {{ user.email }}
                          </a>
                          <span v-else>—</span>
                        </div>
                      </div>
                      <div class="datagrid-item">
                        <div class="datagrid-title">Position</div>
                        <div class="datagrid-content">{{ user.position || '—' }}</div>
                      </div>
                      <div class="datagrid-item">
                        <div class="datagrid-title">Role</div>
                        <div class="datagrid-content">
                          <span class="badge" :class="roleInfo.badgeClass">
                            {{ roleInfo.label }}
                          </span>
                        </div>
                      </div>
                      <div class="datagrid-item">
                        <div class="datagrid-title">Status</div>
                        <div class="datagrid-content">
                          <span class="badge" :class="statusInfo.badgeClass">
                            {{ statusInfo.label }}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div class="col-12">
                <div class="card">
                  <div class="card-header">
                    <h2 class="card-title">Account Activity</h2>
                  </div>
                  <div class="card-body">
                    <ul class="timeline mb-0">
                      <li
                        v-for="event in timelineEvents"
                        :key="event.id"
                        class="timeline-event"
                      >
                        <div class="timeline-event-icon" :class="event.iconClass">
                          <i class="icon" :class="event.icon" aria-hidden="true"></i>
                        </div>
                        <div class="card timeline-event-card">
                          <div class="card-body">
                            <div class="text-secondary float-end small">{{ event.date }}</div>
                            <h3 class="h4 mb-1">{{ event.title }}</h3>
                            <p class="text-secondary mb-0">{{ event.description }}</p>
                          </div>
                        </div>
                      </li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div class="col-lg-4">
            <div class="row row-cards">
              <div class="col-12">
                <div class="card">
                  <div class="card-body">
                    <h2 class="card-title">Basic info</h2>
                    <ul class="list-icon mb-0">
                      <li>
                        <i class="ti ti-briefcase icon" aria-hidden="true"></i>
                        <span>
                          Position: <strong>{{ user.position || 'Not specified' }}</strong>
                        </span>
                      </li>
                      <li>
                        <i class="ti ti-shield icon" aria-hidden="true"></i>
                        <span>
                          Role: <strong>{{ roleInfo.label }}</strong>
                        </span>
                      </li>
                      <li>
                        <i class="ti ti-mail icon" aria-hidden="true"></i>
                        <span class="text-break">
                          Email: <strong>{{ user.email || '—' }}</strong>
                        </span>
                      </li>
                      <li>
                        <i class="ti ti-calendar icon" aria-hidden="true"></i>
                        <span>
                          Created: <strong>{{ formatDate(user.createdAt) }}</strong>
                        </span>
                      </li>
                      <li>
                        <i class="ti ti-circle-check icon" aria-hidden="true"></i>
                        <span>
                          Confirmed:
                          <strong>
                            {{ user.confirmedAt ? formatDate(user.confirmedAt) : 'Pending' }}
                          </strong>
                        </span>
                      </li>
                      <li>
                        <i class="ti ti-clock-edit icon" aria-hidden="true"></i>
                        <span>
                          Updated: <strong>{{ formatDate(user.updatedAt) }}</strong>
                        </span>
                      </li>
                    </ul>
                  </div>
                </div>
              </div>

              <div v-if="user.id" class="col-12">
                <div class="card">
                  <div class="card-body">
                    <h2 class="card-title">Account Reference</h2>
                    <div class="text-secondary small mb-2">User ID</div>
                    <div class="d-flex align-items-center justify-content-between gap-2">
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
                    </div>
                    <div class="visually-hidden" role="status" aria-live="polite">
                      {{ copiedId ? 'User ID copied to clipboard.' : '' }}
                    </div>
                  </div>
                  <div v-if="isOwnProfile" class="card-footer bg-transparent">
                    <div class="d-flex flex-wrap gap-2">
                      <RouterLink
                        :to="{ name: 'users_settings', query: { section: 'security' } }"
                        class="btn btn-sm"
                      >
                        <i class="ti ti-lock icon" aria-hidden="true"></i>
                        Security
                      </RouterLink>
                      <RouterLink
                        :to="{ name: 'users_settings', query: { section: 'appearance' } }"
                        class="btn btn-sm"
                      >
                        <i class="ti ti-palette icon" aria-hidden="true"></i>
                        Appearance
                      </RouterLink>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
    <!-- END PAGE BODY -->
  </div>
</template>
