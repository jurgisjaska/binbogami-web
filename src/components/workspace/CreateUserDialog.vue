<script setup>
import AlertBanner from '@/components/AlertBanner.vue'
import {
  EMAIL_MAX_LENGTH,
  PROFILE_FIELD_MAX_LENGTH,
  PROFILE_FIELD_MIN_LENGTH,
  USER_ROLE_DEFAULT,
  USER_ROLE_OWNER,
  validateEmailField,
  validateProfileField
} from '@/utils/user.js'
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, useId, watch } from 'vue'

const props = defineProps({
  open: {
    type: Boolean,
    default: false
  },
  assignableRoles: {
    type: Array,
    default: () => []
  },
  actorRole: {
    type: Number,
    default: 0
  },
  loading: {
    type: Boolean,
    default: false
  },
  error: {
    type: String,
    default: null
  }
})

const emit = defineEmits(['update:open', 'submit', 'cancel', 'clear-error'])

const dialogRef = ref(null)
const emailInputRef = ref(null)
const nameInputRef = ref(null)
const surnameInputRef = ref(null)
const positionInputRef = ref(null)
const roleSelectRef = ref(null)

const idPrefix = useId()
const ids = {
  title: `${idPrefix}-title`,
  desc: `${idPrefix}-desc`,
  email: `${idPrefix}-email`,
  emailError: `${idPrefix}-email-error`,
  name: `${idPrefix}-name`,
  nameError: `${idPrefix}-name-error`,
  surname: `${idPrefix}-surname`,
  surnameError: `${idPrefix}-surname-error`,
  position: `${idPrefix}-position`,
  positionHint: `${idPrefix}-position-hint`,
  positionError: `${idPrefix}-position-error`,
  role: `${idPrefix}-role`,
  roleHint: `${idPrefix}-role-hint`,
  roleError: `${idPrefix}-role-error`
}

const defaultRoleValue = computed(
  () => props.assignableRoles[0]?.value ?? USER_ROLE_DEFAULT
)

const isOwner = computed(() => Number(props.actorRole) === USER_ROLE_OWNER)

const form = reactive({
  email: '',
  name: '',
  surname: '',
  position: '',
  role: USER_ROLE_DEFAULT
})

const fieldErrors = reactive({
  email: null,
  name: null,
  surname: null,
  position: null,
  role: null
})

const resetForm = () => {
  form.email = ''
  form.name = ''
  form.surname = ''
  form.position = ''
  form.role = defaultRoleValue.value
  fieldErrors.email = null
  fieldErrors.name = null
  fieldErrors.surname = null
  fieldErrors.position = null
  fieldErrors.role = null
}

const validateSingleField = (field) => {
  if (field === 'email') {
    fieldErrors.email = validateEmailField(form.email)
    return !fieldErrors.email
  }

  if (field === 'role') {
    const selected = Number(form.role)
    const allowed = props.assignableRoles.some((option) => option.value === selected)
    fieldErrors.role = allowed ? null : 'Please select a permitted role.'
    return !fieldErrors.role
  }

  fieldErrors[field] = validateProfileField(field, form[field])
  return !fieldErrors[field]
}

const onFieldBlur = (field) => {
  if (field === 'position' && !form.position.trim()) {
    fieldErrors.position = null
    return
  }
  validateSingleField(field)
}

const onFieldInput = (field) => {
  if (fieldErrors[field]) {
    validateSingleField(field)
  }
  if (props.error) {
    emit('clear-error')
  }
}

const isOutsideDialog = (event, dialog) => {
  const rect = dialog.getBoundingClientRect()
  return (
    event.clientX < rect.left ||
    event.clientX > rect.right ||
    event.clientY < rect.top ||
    event.clientY > rect.bottom
  )
}

let pressedOutside = false
const onPointerDown = (event) => {
  const dialog = dialogRef.value
  if (!dialog || props.loading) return
  pressedOutside = isOutsideDialog(event, dialog)
}

const onPointerUp = (event) => {
  const dialog = dialogRef.value
  if (!dialog || props.loading) return
  if (pressedOutside && isOutsideDialog(event, dialog)) {
    dialog.close('cancel')
  }
  pressedOutside = false
}

const focusInitialControl = async () => {
  await nextTick()
  if (!dialogRef.value?.open) return
  emailInputRef.value?.focus()
}

const syncOpenState = (shouldOpen) => {
  const dialog = dialogRef.value
  if (!dialog) return

  if (shouldOpen && !dialog.open) {
    resetForm()
    dialog.showModal()
    focusInitialControl()
  } else if (!shouldOpen && dialog.open) {
    dialog.close()
  }
}

watch(
  () => props.open,
  (val) => {
    syncOpenState(val)
  }
)

onMounted(() => {
  const dialog = dialogRef.value
  if (dialog && !('closedBy' in HTMLDialogElement.prototype)) {
    dialog.addEventListener('pointerdown', onPointerDown)
    dialog.addEventListener('pointerup', onPointerUp)
  }
  if (props.open) {
    syncOpenState(true)
  }
})

onBeforeUnmount(() => {
  const dialog = dialogRef.value
  if (dialog && !('closedBy' in HTMLDialogElement.prototype)) {
    dialog.removeEventListener('pointerdown', onPointerDown)
    dialog.removeEventListener('pointerup', onPointerUp)
  }
})

const onCancelEvent = (event) => {
  if (props.loading) {
    event.preventDefault()
  }
}

const onClose = () => {
  const dialog = dialogRef.value
  const returnValue = dialog?.returnValue || ''
  if (dialog) {
    dialog.returnValue = ''
  }

  if (props.open) {
    emit('update:open', false)
    if (returnValue !== 'confirm') {
      emit('cancel')
    }
  }
}

const onDismiss = () => {
  if (props.loading) return
  dialogRef.value?.close('cancel')
}

const onSubmit = async () => {
  if (props.loading) return

  const fields = ['email', 'name', 'surname', 'position', 'role']
  let firstInvalid = null

  for (const field of fields) {
    if (!validateSingleField(field) && !firstInvalid) {
      firstInvalid = field
    }
  }

  if (firstInvalid) {
    await nextTick()
    const refs = {
      email: emailInputRef,
      name: nameInputRef,
      surname: surnameInputRef,
      position: positionInputRef,
      role: roleSelectRef
    }
    refs[firstInvalid]?.value?.focus()
    return
  }

  const trimmedPosition = form.position.trim()
  emit('submit', {
    email: form.email.trim().toLowerCase(),
    name: form.name.trim(),
    surname: form.surname.trim(),
    position: trimmedPosition || null,
    role: Number(form.role)
  })
}
</script>

<template>
  <dialog
    ref="dialogRef"
    class="modal modal-blur workspace-user-dialog"
    :closedby="loading ? 'none' : 'any'"
    :aria-labelledby="ids.title"
    :aria-describedby="ids.desc"
    @cancel="onCancelEvent"
    @close="onClose"
  >
    <div v-if="open" class="modal-content">
      <div class="modal-header">
        <h1 :id="ids.title" class="modal-title h4">Add User</h1>
        <button
          type="button"
          class="btn-close"
          aria-label="Close"
          :disabled="loading"
          @click="onDismiss"
        ></button>
      </div>

      <form novalidate @submit.prevent="onSubmit">
        <div class="modal-body">
          <p :id="ids.desc" class="text-secondary mb-3">
            Create a confirmed workspace account. A password setup link will be emailed to the user.
          </p>

          <AlertBanner
            v-if="error"
            variant="danger"
            :message="error"
            dismissible
            dismiss-label="Dismiss error"
            @dismiss="emit('clear-error')"
          />

          <div class="mb-3">
            <label class="form-label required" :for="ids.email">Email</label>
            <input
              :id="ids.email"
              ref="emailInputRef"
              v-model="form.email"
              name="email"
              type="email"
              class="form-control"
              :class="{ 'is-invalid': Boolean(fieldErrors.email) }"
              autocomplete="email"
              autocorrect="off"
              autocapitalize="none"
              spellcheck="false"
              placeholder="name@example.com"
              required
              autofocus
              :maxlength="EMAIL_MAX_LENGTH"
              :disabled="loading"
              :aria-invalid="fieldErrors.email ? 'true' : 'false'"
              :aria-describedby="fieldErrors.email ? ids.emailError : undefined"
              @blur="onFieldBlur('email')"
              @input="onFieldInput('email')"
            />
            <div v-if="fieldErrors.email" :id="ids.emailError" class="invalid-feedback">
              {{ fieldErrors.email }}
            </div>
          </div>

          <div class="row g-3 mb-3">
            <div class="col-sm-6">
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
                :disabled="loading"
                :aria-invalid="fieldErrors.name ? 'true' : 'false'"
                :aria-describedby="fieldErrors.name ? ids.nameError : undefined"
                @blur="onFieldBlur('name')"
                @input="onFieldInput('name')"
              />
              <div v-if="fieldErrors.name" :id="ids.nameError" class="invalid-feedback">
                {{ fieldErrors.name }}
              </div>
            </div>

            <div class="col-sm-6">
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
                :disabled="loading"
                :aria-invalid="fieldErrors.surname ? 'true' : 'false'"
                :aria-describedby="fieldErrors.surname ? ids.surnameError : undefined"
                @blur="onFieldBlur('surname')"
                @input="onFieldInput('surname')"
              />
              <div v-if="fieldErrors.surname" :id="ids.surnameError" class="invalid-feedback">
                {{ fieldErrors.surname }}
              </div>
            </div>
          </div>

          <div class="row g-3">
            <div class="col-sm-6">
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
                placeholder="e.g. Major General"
                :maxlength="PROFILE_FIELD_MAX_LENGTH"
                :disabled="loading"
                :aria-invalid="fieldErrors.position ? 'true' : 'false'"
                :aria-describedby="
                  fieldErrors.position
                    ? `${ids.positionHint} ${ids.positionError}`
                    : ids.positionHint
                "
                @blur="onFieldBlur('position')"
                @input="onFieldInput('position')"
              />
              <div :id="ids.positionHint" class="form-hint">
                Optional. 3–63 characters if provided.
              </div>
              <div
                v-if="fieldErrors.position"
                :id="ids.positionError"
                class="invalid-feedback d-block"
              >
                {{ fieldErrors.position }}
              </div>
            </div>

            <div class="col-sm-6">
              <label class="form-label required" :for="ids.role">Role</label>
              <select
                :id="ids.role"
                ref="roleSelectRef"
                v-model.number="form.role"
                name="role"
                class="form-select"
                :class="{ 'is-invalid': Boolean(fieldErrors.role) }"
                required
                :disabled="loading || assignableRoles.length === 0"
                :aria-invalid="fieldErrors.role ? 'true' : 'false'"
                :aria-describedby="
                  fieldErrors.role ? `${ids.roleHint} ${ids.roleError}` : ids.roleHint
                "
                @change="onFieldInput('role')"
              >
                <option
                  v-for="option in assignableRoles"
                  :key="option.value"
                  :value="option.value"
                >
                  {{ option.label }}
                </option>
              </select>
              <div :id="ids.roleHint" class="form-hint">
                {{
                  isOwner
                    ? 'Select the workspace role for this user.'
                    : 'You can assign roles below your own role level.'
                }}
              </div>
              <div v-if="fieldErrors.role" :id="ids.roleError" class="invalid-feedback d-block">
                {{ fieldErrors.role }}
              </div>
            </div>
          </div>
        </div>

        <div class="modal-footer">
          <button type="button" class="btn" :disabled="loading" @click="onDismiss">
            Cancel
          </button>
          <button type="submit" class="btn btn-primary ms-auto" :disabled="loading">
            <span
              v-if="loading"
              class="spinner-border spinner-border-sm me-2"
              role="status"
              aria-hidden="true"
            ></span>
            <i v-else class="ti ti-user-plus icon me-2" aria-hidden="true"></i>
            Create User
          </button>
        </div>
      </form>
    </div>
  </dialog>
</template>

<style scoped>
.workspace-user-dialog {
  inset: 0;
  margin: auto;
  padding: 0;
  border: 0;
  background: transparent;
  width: min(var(--modal-width, 540px), calc(100vw - 2rem));
  height: fit-content;
  max-width: none;
  max-height: calc(100dvh - 2rem);
  overflow: visible;
}

.workspace-user-dialog[open] {
  display: block;
}

.workspace-user-dialog:modal {
  overscroll-behavior: contain;
}

.workspace-user-dialog::backdrop {
  overflow: hidden;
  overscroll-behavior: contain;
}
</style>
