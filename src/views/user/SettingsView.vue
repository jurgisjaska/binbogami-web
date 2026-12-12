<script setup>
import AlertBanner from '@/components/AlertBanner.vue'
import ConfirmDialog from '@/components/ConfirmDialog.vue'
import UserAvatar from '@/components/user/UserAvatar.vue'
import { useTokenStore } from '@/stores/token.js'
import { useUserStore } from '@/stores/user.js'
import { formatDate } from '@/utils/date.js'
import { applyTheme, getStoredTheme } from '@/utils/theme.js'
import {
  normalizeUser,
  PROFILE_FIELD_MAX_LENGTH,
  PROFILE_FIELD_MIN_LENGTH,
  USER_PICTURE_ACCEPT,
  validateProfileField,
  validateUserPictureFile
} from '@/utils/user.js'
import { invalidateUserPicture } from '@/utils/userPictureCache.js'
import { jwtDecode } from 'jwt-decode'
import { computed, inject, nextTick, onMounted, reactive, ref, useId, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'

const VALID_SECTIONS = ['account', 'security', 'appearance']

const userApi = inject('userApi')
const authApi = inject('authApi')
const route = useRoute()
const router = useRouter()
const userStore = useUserStore()
const tokenStore = useTokenStore()

const idPrefix = useId()
const ids = {
  picture: `${idPrefix}-picture`,
  pictureHint: `${idPrefix}-picture-hint`,
  pictureError: `${idPrefix}-picture-error`,
  name: `${idPrefix}-name`,
  nameError: `${idPrefix}-name-error`,
  surname: `${idPrefix}-surname`,
  surnameError: `${idPrefix}-surname-error`,
  position: `${idPrefix}-position`,
  positionHint: `${idPrefix}-position-hint`,
  positionError: `${idPrefix}-position-error`,
  email: `${idPrefix}-email`,
  emailHint: `${idPrefix}-email-hint`
}

const pictureInputRef = ref(null)
const nameInputRef = ref(null)
const surnameInputRef = ref(null)
const positionInputRef = ref(null)

const form = reactive({
  name: '',
  surname: '',
  position: ''
})

const touched = reactive({
  name: false,
  surname: false,
  position: false
})

const fieldErrors = reactive({
  name: null,
  surname: null,
  position: null
})

const saving = ref(false)
const accountNotice = ref(null)
const accountError = ref(null)

const uploadingPicture = ref(false)
const deletingPicture = ref(false)
const removePictureDialogOpen = ref(false)
const pictureError = ref(null)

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

const syncFormFromUser = (source) => {
  form.name = source?.name || ''
  form.surname = source?.surname || ''
  form.position = source?.position || ''
  touched.name = false
  touched.surname = false
  touched.position = false
  fieldErrors.name = null
  fieldErrors.surname = null
  fieldErrors.position = null
}

watch(
  user,
  (nextUser, prevUser) => {
    if (!prevUser || nextUser?.id !== prevUser?.id) {
      syncFormFromUser(nextUser)
    }
  },
  { immediate: true }
)

const isDirty = computed(() => {
  const savedName = (user.value?.name || '').trim()
  const savedSurname = (user.value?.surname || '').trim()
  const savedPosition = (user.value?.position || '').trim()

  return (
    form.name.trim() !== savedName ||
    form.surname.trim() !== savedSurname ||
    form.position.trim() !== savedPosition
  )
})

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

onMounted(async () => {
  try {
    const response = await userApi.get('/v1/users/me')
    const freshUser = normalizeUser(response.data?.data ?? response.data)
    if (freshUser) {
      const wasDirty = isDirty.value
      userStore.set(freshUser)
      if (!wasDirty) {
        syncFormFromUser(freshUser)
      }
    }
  } catch {
    // Keep cached user profile if background sync fails
  }
})

const validateSingleField = (field) => {
  fieldErrors[field] = validateProfileField(field, form[field])
  return !fieldErrors[field]
}

const onFieldBlur = (field) => {
  touched[field] = true
  validateSingleField(field)
}

const onFieldInput = (field) => {
  if (fieldErrors[field]) {
    validateSingleField(field)
  }
}

const resetForm = () => {
  syncFormFromUser(user.value)
  accountError.value = null
}

const saveProfile = async () => {
  if (saving.value) return

  accountNotice.value = null
  accountError.value = null

  const fields = ['name', 'surname', 'position']
  let firstInvalidField = null

  for (const field of fields) {
    touched[field] = true
    if (!validateSingleField(field) && !firstInvalidField) {
      firstInvalidField = field
    }
  }

  if (firstInvalidField) {
    await nextTick()
    const refs = {
      name: nameInputRef,
      surname: surnameInputRef,
      position: positionInputRef
    }
    refs[firstInvalidField]?.value?.focus()
    return
  }

  saving.value = true

  try {
    const trimmedPosition = form.position.trim()
    const payload = {
      name: form.name.trim(),
      surname: form.surname.trim(),
      position: trimmedPosition || null
    }
    const response = await userApi.put('/v1/users/me', payload)
    const updatedUser = normalizeUser(response.data?.data ?? response.data)
    if (updatedUser) {
      userStore.set(updatedUser)
      syncFormFromUser(updatedUser)
    }
    accountNotice.value = 'Profile updated successfully.'
  } catch (e) {
    accountError.value = e.response?.data?.message || 'Failed to update profile.'
  } finally {
    saving.value = false
  }
}

const triggerPicturePicker = () => {
  if (uploadingPicture.value || deletingPicture.value) return
  pictureError.value = null
  pictureInputRef.value?.click()
}

const onPictureChange = async (event) => {
  const file = event.target.files?.[0]
  if (event.target) {
    event.target.value = ''
  }
  if (!file) return

  pictureError.value = null
  accountNotice.value = null
  accountError.value = null

  const validationError = validateUserPictureFile(file)
  if (validationError) {
    pictureError.value = validationError
    return
  }

  uploadingPicture.value = true
  const formData = new FormData()
  formData.append('file', file)

  try {
    const response = await userApi.post('/v1/users/me/picture', formData)
    const updatedUser = normalizeUser(response.data?.data ?? response.data)
    if (updatedUser) {
      userStore.set(updatedUser)
      invalidateUserPicture(updatedUser.id)
    }
    accountNotice.value = 'Profile picture updated.'
  } catch (e) {
    pictureError.value = e.response?.data?.message || 'Failed to upload profile picture.'
  } finally {
    uploadingPicture.value = false
  }
}

const onConfirmRemovePicture = async () => {
  deletingPicture.value = true
  pictureError.value = null
  accountNotice.value = null
  accountError.value = null

  try {
    const response = await userApi.delete('/v1/users/me/picture')
    const updatedUser = normalizeUser(response.data?.data ?? response.data)
    removePictureDialogOpen.value = false
    if (updatedUser) {
      userStore.set(updatedUser)
      invalidateUserPicture(updatedUser.id)
    }
    accountNotice.value = 'Profile picture removed.'
  } catch (e) {
    removePictureDialogOpen.value = false
    pictureError.value = e.response?.data?.message || 'Failed to remove profile picture.'
  } finally {
    deletingPicture.value = false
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
            <h1 class="page-title">Account Settings</h1>
          </div>
          <div class="col-auto ms-auto">
            <RouterLink :to="{ name: 'users_profile' }" class="btn">
              <i class="ti ti-user icon" aria-hidden="true"></i>
              View Profile
            </RouterLink>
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
                <h2 class="subheader">Settings</h2>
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
              </div>
            </div>
            <!-- END SETTINGS NAV -->

            <!-- BEGIN SETTINGS CONTENT -->
            <div class="col-12 col-md-9 d-flex flex-column">
              <!-- MY ACCOUNT -->
              <template v-if="activeSection === 'account'">
                <form class="d-flex flex-column flex-fill" novalidate @submit.prevent="saveProfile">
                  <div class="card-body">
                    <h2 class="mb-4">My Account</h2>

                    <AlertBanner
                      v-if="accountNotice"
                      variant="success"
                      :message="accountNotice"
                      dismissible
                      dismiss-label="Dismiss notification"
                      @dismiss="accountNotice = null"
                    />
                    <AlertBanner
                      v-if="accountError"
                      variant="danger"
                      :message="accountError"
                      dismissible
                      dismiss-label="Dismiss error"
                      @dismiss="accountError = null"
                    />

                    <h3 class="card-title">Profile Picture</h3>
                    <div class="row align-items-center g-3">
                      <div class="col-auto">
                        <UserAvatar :user="user" size="xl" />
                      </div>
                      <div class="col">
                        <input
                          :id="ids.picture"
                          ref="pictureInputRef"
                          type="file"
                          name="file"
                          class="visually-hidden"
                          :accept="USER_PICTURE_ACCEPT"
                          :disabled="uploadingPicture || deletingPicture"
                          :aria-describedby="
                            pictureError ? `${ids.pictureHint} ${ids.pictureError}` : ids.pictureHint
                          "
                          @change="onPictureChange"
                        />
                        <div class="btn-list">
                          <button
                            type="button"
                            class="btn btn-outline-primary"
                            :disabled="uploadingPicture || deletingPicture"
                            @click="triggerPicturePicker"
                          >
                            <span
                              v-if="uploadingPicture"
                              class="spinner-border spinner-border-sm me-2"
                              role="status"
                              aria-hidden="true"
                            ></span>
                            <i v-else class="ti ti-upload icon" aria-hidden="true"></i>
                            {{ user?.picture ? 'Change Photo' : 'Upload Photo' }}
                          </button>
                          <button
                            v-if="user?.picture"
                            type="button"
                            class="btn btn-outline-danger"
                            :disabled="uploadingPicture || deletingPicture"
                            @click="removePictureDialogOpen = true"
                          >
                            <i class="ti ti-trash icon" aria-hidden="true"></i>
                            Remove Photo
                          </button>
                        </div>
                        <div :id="ids.pictureHint" class="form-hint mt-2">
                          JPEG, PNG, WebP, or GIF. Maximum size: 5 MB.
                        </div>
                        <div
                          v-if="pictureError"
                          :id="ids.pictureError"
                          class="invalid-feedback d-block"
                          role="alert"
                        >
                          <i class="fa-solid fa-circle-exclamation me-1" aria-hidden="true"></i>
                          {{ pictureError }}
                        </div>
                      </div>
                    </div>

                    <h3 class="card-title mt-4">Basic Information</h3>
                    <div class="row g-3">
                      <div class="col-md-6">
                        <label class="form-label required" :for="ids.name">Name</label>
                        <input
                          :id="ids.name"
                          ref="nameInputRef"
                          v-model="form.name"
                          name="name"
                          type="text"
                          class="form-control"
                          :class="{ 'is-invalid': Boolean(fieldErrors.name) }"
                          autocomplete="given-name"
                          required
                          :minlength="PROFILE_FIELD_MIN_LENGTH"
                          :maxlength="PROFILE_FIELD_MAX_LENGTH"
                          :disabled="saving"
                          :aria-invalid="fieldErrors.name ? 'true' : 'false'"
                          :aria-describedby="fieldErrors.name ? ids.nameError : undefined"
                          @blur="onFieldBlur('name')"
                          @input="onFieldInput('name')"
                        />
                        <div v-if="fieldErrors.name" :id="ids.nameError" class="invalid-feedback">
                          {{ fieldErrors.name }}
                        </div>
                      </div>

                      <div class="col-md-6">
                        <label class="form-label required" :for="ids.surname">Surname</label>
                        <input
                          :id="ids.surname"
                          ref="surnameInputRef"
                          v-model="form.surname"
                          name="surname"
                          type="text"
                          class="form-control"
                          :class="{ 'is-invalid': Boolean(fieldErrors.surname) }"
                          autocomplete="family-name"
                          required
                          :minlength="PROFILE_FIELD_MIN_LENGTH"
                          :maxlength="PROFILE_FIELD_MAX_LENGTH"
                          :disabled="saving"
                          :aria-invalid="fieldErrors.surname ? 'true' : 'false'"
                          :aria-describedby="fieldErrors.surname ? ids.surnameError : undefined"
                          @blur="onFieldBlur('surname')"
                          @input="onFieldInput('surname')"
                        />
                        <div
                          v-if="fieldErrors.surname"
                          :id="ids.surnameError"
                          class="invalid-feedback"
                        >
                          {{ fieldErrors.surname }}
                        </div>
                      </div>

                      <div class="col-md-6">
                        <label class="form-label" :for="ids.position">Position</label>
                        <input
                          :id="ids.position"
                          ref="positionInputRef"
                          v-model="form.position"
                          name="position"
                          type="text"
                          class="form-control"
                          :class="{ 'is-invalid': Boolean(fieldErrors.position) }"
                          autocomplete="organization-title"
                          placeholder="e.g. Software Engineer"
                          :maxlength="PROFILE_FIELD_MAX_LENGTH"
                          :disabled="saving"
                          :aria-invalid="fieldErrors.position ? 'true' : 'false'"
                          :aria-describedby="
                            fieldErrors.position ? ids.positionError : ids.positionHint
                          "
                          @blur="onFieldBlur('position')"
                          @input="onFieldInput('position')"
                        />
                        <div
                          v-if="fieldErrors.position"
                          :id="ids.positionError"
                          class="invalid-feedback d-block"
                        >
                          {{ fieldErrors.position }}
                        </div>
                        <div v-else :id="ids.positionHint" class="form-hint">
                          Optional. Leave blank to clear.
                        </div>
                      </div>

                      <div class="col-md-6">
                        <label class="form-label" :for="ids.email">Email</label>
                        <input
                          :id="ids.email"
                          name="email"
                          type="email"
                          class="form-control"
                          autocomplete="email"
                          :value="user?.email || ''"
                          :aria-describedby="ids.emailHint"
                          readonly
                        />
                        <div :id="ids.emailHint" class="form-hint">
                          Managed by your workspace administrator.
                        </div>
                      </div>
                    </div>
                  </div>

                  <div class="card-footer bg-transparent mt-auto">
                    <div class="btn-list justify-content-end">
                      <button
                        type="button"
                        class="btn"
                        :disabled="!isDirty || saving"
                        @click="resetForm"
                      >
                        Reset
                      </button>
                      <button type="submit" class="btn btn-primary" :disabled="saving">
                        <span
                          v-if="saving"
                          class="spinner-border spinner-border-sm me-2"
                          role="status"
                          aria-hidden="true"
                        ></span>
                        Save Changes
                      </button>
                    </div>
                  </div>
                </form>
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
                    Send a password reset link to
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

                  <h3 class="card-title mt-4">Current Session</h3>
                  <p class="card-subtitle">
                    <template v-if="sessionExpiresAt">
                      Your current session expires on <strong>{{ sessionExpiresAt }}</strong>.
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
                      <div
                        v-for="choice in themeChoices"
                        :key="choice.value"
                        class="col-12 col-sm-4"
                      >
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

    <ConfirmDialog
      v-model:open="removePictureDialogOpen"
      title="Remove profile picture"
      confirm-label="Remove"
      variant="danger"
      :loading="deletingPicture"
      @confirm="onConfirmRemovePicture"
    >
      Are you sure you want to remove your profile picture? Your initials will be shown instead.
    </ConfirmDialog>
  </div>
</template>
