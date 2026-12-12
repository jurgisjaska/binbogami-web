<script setup>
import AlertBanner from '@/components/AlertBanner.vue'
import UserAvatar from '@/components/user/UserAvatar.vue'
import { useTokenStore } from '@/stores/token.js'
import { useUserStore } from '@/stores/user.js'
import { formatDate } from '@/utils/date.js'
import { applyTheme, getStoredTheme } from '@/utils/theme.js'
import {
  formatUserName,
  getUserRole,
  getUserStatus,
  isUserAdmin,
  normalizeUser
} from '@/utils/user.js'
import { jwtDecode } from 'jwt-decode'
import { computed, inject, ref, useId } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'

const VALID_SECTIONS = ['account', 'security', 'appearance']

const userApi = inject('userApi')
const authApi = inject('authApi')
const route = useRoute()
const router = useRouter()
const userStore = useUserStore()
const tokenStore = useTokenStore()

const nameId = useId()
const surnameId = useId()
const positionId = useId()
const emailId = useId()

const syncing = ref(false)
const syncMessage = ref(null)
const syncError = ref(null)

const sendingReset = ref(false)
const resetSuccess = ref(null)
const resetError = ref(null)

const selectedTheme = ref(getStoredTheme())
const themeStatus = ref('')

const activeSection = computed(() => {
  const requested = typeof route.query.section === 'string' ? route.query.section : 'account'
  return VALID_SECTIONS.includes(requested) ? requested : 'account'
})

const user = computed(() => normalizeUser(userStore.get))
const isAdmin = computed(() => isUserAdmin(user.value))
const fullName = computed(() => formatUserName(user.value) || 'Account')
const roleInfo = computed(() => getUserRole(user.value?.role))
const statusInfo = computed(() => getUserStatus(user.value))

const sessionExpiresAt = computed(() => {
  const rawToken = tokenStore.get
  if (!rawToken) return null

  let payload = rawToken
  if (typeof rawToken === 'string') {
    try {
      payload = jwtDecode(rawToken)
    } catch {
      return null
    }
  }

  if (payload && typeof payload.exp === 'number') {
    return formatDate(new Date(payload.exp * 1000))
  }
  return null
})

const navItems = [
  {
    id: 'account',
    label: 'My Account',
    icon: 'ti ti-user-circle',
    to: { name: 'users_settings' }
  },
  {
    id: 'security',
    label: 'Security',
    icon: 'ti ti-lock',
    to: { name: 'users_settings', query: { section: 'security' } }
  },
  {
    id: 'appearance',
    label: 'Appearance',
    icon: 'ti ti-palette',
    to: { name: 'users_settings', query: { section: 'appearance' } }
  }
]

const themeChoices = [
  { value: 'auto', label: 'Auto', description: 'Match your system preference' },
  { value: 'light', label: 'Light', description: 'Bright workspace appearance' },
  { value: 'dark', label: 'Dark', description: 'Low-glare dark appearance' }
]

const refreshProfile = async () => {
  syncing.value = true
  syncMessage.value = null
  syncError.value = null

  try {
    const response = await userApi.get('/v1/users/me')
    const freshUser = normalizeUser(response.data?.data ?? response.data)
    if (freshUser) {
      userStore.set(freshUser)
    }
    syncMessage.value = 'Profile details refreshed.'
  } catch (e) {
    syncError.value = e.response?.data?.message || 'Failed to refresh profile details.'
  } finally {
    syncing.value = false
  }
}

const requestPasswordReset = async () => {
  const email = user.value?.email
  if (!email) return

  sendingReset.value = true
  resetSuccess.value = null
  resetError.value = null

  try {
    await authApi.post('auth/forgot-password', { email })
    resetSuccess.value = `Password reset instructions have been sent to ${email}.`
  } catch (e) {
    resetError.value = e.response?.data?.message || 'Failed to send password reset instructions.'
  } finally {
    sendingReset.value = false
  }
}

const selectTheme = (mode) => {
  const applied = applyTheme(mode)
  selectedTheme.value = applied
  const match = themeChoices.find((choice) => choice.value === applied)
  themeStatus.value = `Color scheme set to ${match?.label || applied}.`
}

const signout = () => {
  tokenStore.clear()
  userStore.clear()
  router.push({ name: 'home' })
}
</script>

<template>
  <div class="settings-view">
    <div class="page-header d-print-none">
      <div class="container-xl">
        <div class="row g-2 align-items-center">
          <div class="col">
            <div class="page-pretitle">User Profile</div>
            <h1 class="page-title">Account Settings</h1>
          </div>
          <div class="col-auto ms-auto">
            <div class="btn-list">
              <RouterLink :to="{ name: 'users_profile' }" class="btn">
                <i class="ti ti-user icon" aria-hidden="true"></i>
                View Profile
              </RouterLink>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div class="page-body">
      <div class="container-xl">
        <div class="card">
          <div class="row g-0">
            <!-- BEGIN SETTINGS NAV -->
            <div class="col-12 col-md-3 border-end">
              <div class="card-body">
                <h2 class="subheader">Account settings</h2>
                <nav aria-label="Account settings" class="list-group list-group-transparent">
                  <RouterLink
                    v-for="item in navItems"
                    :key="item.id"
                    :to="item.to"
                    class="list-group-item list-group-item-action d-flex align-items-center"
                    :class="{ active: activeSection === item.id }"
                    :aria-current="activeSection === item.id ? 'page' : undefined"
                  >
                    <i class="icon me-2" :class="item.icon" aria-hidden="true"></i>
                    {{ item.label }}
                  </RouterLink>
                </nav>

                <h2 class="subheader mt-4">Shortcuts</h2>
                <nav aria-label="Profile shortcuts" class="list-group list-group-transparent">
                  <RouterLink
                    :to="{ name: 'users_profile' }"
                    class="list-group-item list-group-item-action d-flex align-items-center"
                  >
                    <i class="ti ti-id icon me-2" aria-hidden="true"></i>
                    My Profile
                  </RouterLink>
                  <RouterLink
                    v-if="isAdmin"
                    :to="{ name: 'workspace' }"
                    class="list-group-item list-group-item-action d-flex align-items-center"
                  >
                    <i class="ti ti-building-cog icon me-2" aria-hidden="true"></i>
                    Workspace
                  </RouterLink>
                </nav>
              </div>
            </div>
            <!-- END SETTINGS NAV -->

            <!-- BEGIN SETTINGS CONTENT -->
            <div class="col-12 col-md-9 d-flex flex-column">
              <!-- MY ACCOUNT -->
              <template v-if="activeSection === 'account'">
                <div class="card-body">
                  <h2 class="mb-4">My Account</h2>

                  <AlertBanner
                    v-if="syncMessage"
                    variant="success"
                    :message="syncMessage"
                    dismissible
                    dismiss-label="Dismiss notification"
                    @dismiss="syncMessage = null"
                  />
                  <AlertBanner
                    v-if="syncError"
                    variant="danger"
                    :message="syncError"
                    dismissible
                    dismiss-label="Dismiss error"
                    @dismiss="syncError = null"
                  />

                  <h3 class="card-title">Profile Details</h3>
                  <div class="row align-items-center g-3">
                    <div class="col-auto">
                      <UserAvatar :user="user" size="xl" />
                    </div>
                    <div class="col">
                      <div class="d-flex flex-wrap align-items-center gap-2">
                        <span class="fw-semibold fs-3">{{ fullName }}</span>
                        <span class="badge" :class="roleInfo.badgeClass">{{ roleInfo.label }}</span>
                        <span class="badge" :class="statusInfo.badgeClass">
                          {{ statusInfo.label }}
                        </span>
                      </div>
                      <div class="text-secondary mt-1">
                        Your avatar displays your account initials.
                      </div>
                    </div>
                  </div>

                  <h3 class="card-title mt-4">Personal Information</h3>
                  <p class="card-subtitle">
                    Your account details are currently managed by your workspace administrator.
                  </p>
                  <div class="row g-3">
                    <div class="col-md">
                      <label class="form-label" :for="nameId">Name</label>
                      <input
                        :id="nameId"
                        name="name"
                        type="text"
                        class="form-control"
                        autocomplete="given-name"
                        :value="user?.name || ''"
                        readonly
                      />
                    </div>
                    <div class="col-md">
                      <label class="form-label" :for="surnameId">Surname</label>
                      <input
                        :id="surnameId"
                        name="surname"
                        type="text"
                        class="form-control"
                        autocomplete="family-name"
                        :value="user?.surname || ''"
                        readonly
                      />
                    </div>
                    <div class="col-md">
                      <label class="form-label" :for="positionId">Position</label>
                      <input
                        :id="positionId"
                        name="position"
                        type="text"
                        class="form-control"
                        autocomplete="organization-title"
                        :value="user?.position || ''"
                        placeholder="Not specified"
                        readonly
                      />
                    </div>
                  </div>

                  <h3 class="card-title mt-4">Email</h3>
                  <p class="card-subtitle">
                    This address is used to sign in and receive password recovery emails.
                  </p>
                  <div class="row g-2">
                    <div class="col-md-6">
                      <label class="form-label visually-hidden" :for="emailId">Email</label>
                      <input
                        :id="emailId"
                        name="email"
                        type="email"
                        class="form-control"
                        autocomplete="email"
                        :value="user?.email || ''"
                        readonly
                      />
                    </div>
                  </div>

                  <h3 class="card-title mt-4">Workspace Membership</h3>
                  <div class="datagrid mt-3">
                    <div class="datagrid-item">
                      <div class="datagrid-title">Role</div>
                      <div class="datagrid-content">
                        <span class="badge" :class="roleInfo.badgeClass">{{ roleInfo.label }}</span>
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
                    <div class="datagrid-item">
                      <div class="datagrid-title">Member Since</div>
                      <div class="datagrid-content">{{ formatDate(user?.createdAt) }}</div>
                    </div>
                    <div class="datagrid-item">
                      <div class="datagrid-title">Last Updated</div>
                      <div class="datagrid-content">{{ formatDate(user?.updatedAt) }}</div>
                    </div>
                  </div>
                </div>

                <div class="card-footer bg-transparent mt-auto">
                  <div class="btn-list justify-content-end">
                    <RouterLink :to="{ name: 'users_profile' }" class="btn">
                      View Profile
                    </RouterLink>
                    <button
                      type="button"
                      class="btn btn-primary"
                      :disabled="syncing"
                      @click="refreshProfile"
                    >
                      <span
                        v-if="syncing"
                        class="spinner-border spinner-border-sm me-2"
                        role="status"
                        aria-hidden="true"
                      ></span>
                      <i v-else class="ti ti-refresh icon" aria-hidden="true"></i>
                      Refresh Profile
                    </button>
                  </div>
                </div>
              </template>

              <!-- SECURITY -->
              <template v-else-if="activeSection === 'security'">
                <div class="card-body">
                  <h2 class="mb-4">Security</h2>

                  <AlertBanner
                    v-if="resetSuccess"
                    variant="success"
                    :message="resetSuccess"
                    dismissible
                    dismiss-label="Dismiss notification"
                    @dismiss="resetSuccess = null"
                  />
                  <AlertBanner
                    v-if="resetError"
                    variant="danger"
                    :message="resetError"
                    dismissible
                    dismiss-label="Dismiss error"
                    @dismiss="resetError = null"
                  />

                  <h3 class="card-title">Password</h3>
                  <p class="card-subtitle">
                    Request a password reset email for
                    <strong>{{ user?.email || 'your account' }}</strong>
                    to set a new password.
                  </p>
                  <div>
                    <button
                      type="button"
                      class="btn btn-primary"
                      :disabled="sendingReset || !user?.email"
                      @click="requestPasswordReset"
                    >
                      <span
                        v-if="sendingReset"
                        class="spinner-border spinner-border-sm me-2"
                        role="status"
                        aria-hidden="true"
                      ></span>
                      <i v-else class="ti ti-mail-forward icon" aria-hidden="true"></i>
                      Send password reset email
                    </button>
                  </div>

                  <h3 class="card-title mt-4">Account Verification</h3>
                  <p class="card-subtitle">
                    Email verification status for your workspace account.
                  </p>
                  <div class="d-flex flex-wrap align-items-center gap-2">
                    <span class="badge" :class="statusInfo.badgeClass">{{ statusInfo.label }}</span>
                    <span class="text-secondary small">
                      <template v-if="user?.confirmedAt">
                        Confirmed on {{ formatDate(user.confirmedAt) }}
                      </template>
                      <template v-else>Awaiting email confirmation</template>
                    </span>
                  </div>

                  <h3 class="card-title mt-4">Current Session</h3>
                  <p class="card-subtitle">
                    <template v-if="sessionExpiresAt">
                      Your current session token expires on
                      <strong>{{ sessionExpiresAt }}</strong>.
                    </template>
                    <template v-else>
                      You are currently signed in on this browser.
                    </template>
                  </p>
                  <div>
                    <button type="button" class="btn btn-outline-danger" @click="signout">
                      <i class="ti ti-logout icon" aria-hidden="true"></i>
                      Sign Out
                    </button>
                  </div>
                </div>
              </template>

              <!-- APPEARANCE -->
              <template v-else>
                <div class="card-body">
                  <h2 class="mb-4">Appearance</h2>

                  <h3 class="card-title">Color Scheme</h3>
                  <p class="card-subtitle">
                    Choose the look of Binbogami on this device. Your preference is saved in this
                    browser.
                  </p>

                  <fieldset class="border-0 p-0 m-0">
                    <legend class="visually-hidden">Color scheme</legend>
                    <div class="row g-3">
                      <div v-for="choice in themeChoices" :key="choice.value" class="col-12 col-sm-4">
                        <label class="form-imagecheck w-100">
                          <input
                            type="radio"
                            name="theme"
                            :value="choice.value"
                            :checked="selectedTheme === choice.value"
                            class="form-imagecheck-input"
                            @change="selectTheme(choice.value)"
                          />
                          <span class="form-imagecheck-figure p-2 w-100">
                            <svg
                              v-if="choice.value === 'auto'"
                              xmlns="http://www.w3.org/2000/svg"
                              viewBox="0 0 96 64"
                              class="form-imagecheck-image w-100"
                              aria-hidden="true"
                              focusable="false"
                            >
                              <path
                                d="M6.5 0.5h41.5v63h-41.5a6 6 0 0 1 -6 -6v-51a6 6 0 0 1 6 -6z"
                                fill="#f6f8fb"
                              />
                              <path
                                d="M48 0.5h41.5a6 6 0 0 1 6 6v51a6 6 0 0 1 -6 6h-41.5z"
                                fill="#151f2c"
                              />
                              <path
                                d="M6.5 0.5h41.5v19.5h-47.5v-13.5a6 6 0 0 1 6 -6z"
                                fill="#ffffff"
                              />
                              <path
                                d="M48 0.5h41.5a6 6 0 0 1 6 6v13.5h-47.5z"
                                fill="#1d273b"
                              />
                              <rect x="12" y="30" width="32" height="5" rx="2.5" fill="#dce1e7" />
                              <rect x="52" y="30" width="22" height="5" rx="2.5" fill="#3b4859" />
                              <rect x="12" y="41" width="32" height="5" rx="2.5" fill="#dce1e7" />
                              <rect x="52" y="41" width="32" height="5" rx="2.5" fill="#3b4859" />
                              <rect x="12" y="52" width="22" height="5" rx="2.5" fill="#dce1e7" />
                              <rect
                                x="0.5"
                                y="0.5"
                                width="95"
                                height="63"
                                rx="6"
                                fill="none"
                                stroke="var(--border-color, #dce1e7)"
                              />
                            </svg>
                            <svg
                              v-else-if="choice.value === 'light'"
                              xmlns="http://www.w3.org/2000/svg"
                              viewBox="0 0 96 64"
                              class="form-imagecheck-image w-100"
                              aria-hidden="true"
                              focusable="false"
                            >
                              <rect x="0.5" y="0.5" width="95" height="63" rx="6" fill="#f6f8fb" />
                              <path
                                d="M6.5 0.5h83a6 6 0 0 1 6 6v13.5h-95v-13.5a6 6 0 0 1 6 -6z"
                                fill="#ffffff"
                              />
                              <rect x="12" y="30" width="46" height="5" rx="2.5" fill="#dce1e7" />
                              <rect x="12" y="41" width="72" height="5" rx="2.5" fill="#dce1e7" />
                              <rect x="12" y="52" width="30" height="5" rx="2.5" fill="#dce1e7" />
                              <rect
                                x="0.5"
                                y="0.5"
                                width="95"
                                height="63"
                                rx="6"
                                fill="none"
                                stroke="var(--border-color, #dce1e7)"
                              />
                            </svg>
                            <svg
                              v-else
                              xmlns="http://www.w3.org/2000/svg"
                              viewBox="0 0 96 64"
                              class="form-imagecheck-image w-100"
                              aria-hidden="true"
                              focusable="false"
                            >
                              <rect x="0.5" y="0.5" width="95" height="63" rx="6" fill="#151f2c" />
                              <path
                                d="M6.5 0.5h83a6 6 0 0 1 6 6v13.5h-95v-13.5a6 6 0 0 1 6 -6z"
                                fill="#1d273b"
                              />
                              <rect x="12" y="30" width="46" height="5" rx="2.5" fill="#3b4859" />
                              <rect x="12" y="41" width="72" height="5" rx="2.5" fill="#3b4859" />
                              <rect x="12" y="52" width="30" height="5" rx="2.5" fill="#3b4859" />
                              <rect
                                x="0.5"
                                y="0.5"
                                width="95"
                                height="63"
                                rx="6"
                                fill="none"
                                stroke="var(--border-color, #3b4859)"
                              />
                            </svg>
                            <span class="form-imagecheck-caption d-block mt-2 fw-medium">
                              {{ choice.label }}
                            </span>
                            <span class="d-block text-secondary small text-center pb-1">
                              {{ choice.description }}
                            </span>
                          </span>
                        </label>
                      </div>
                    </div>
                  </fieldset>

                  <div class="visually-hidden" role="status" aria-live="polite">
                    {{ themeStatus }}
                  </div>
                </div>

                <div class="card-footer bg-transparent mt-auto">
                  <div class="btn-list justify-content-end">
                    <button
                      type="button"
                      class="btn"
                      :disabled="selectedTheme === 'auto'"
                      @click="selectTheme('auto')"
                    >
                      Reset to System Default
                    </button>
                  </div>
                </div>
              </template>
            </div>
            <!-- END SETTINGS CONTENT -->
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
