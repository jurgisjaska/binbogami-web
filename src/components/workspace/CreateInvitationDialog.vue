<script setup>
import AlertBanner from '@/components/AlertBanner.vue'
import {
  EMAIL_MAX_LENGTH,
  USER_ROLE_DEFAULT,
  USER_ROLE_OWNER,
  validateEmailField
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
const roleSelectRef = ref(null)

const idPrefix = useId()
const ids = {
  title: `${idPrefix}-title`,
  desc: `${idPrefix}-desc`,
  email: `${idPrefix}-email`,
  emailError: `${idPrefix}-email-error`,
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
  role: USER_ROLE_DEFAULT
})

const fieldErrors = reactive({
  email: null,
  role: null
})

const resetForm = () => {
  form.email = ''
  form.role = defaultRoleValue.value
  fieldErrors.email = null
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

  return true
}

const onFieldBlur = (field) => {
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

  const fields = ['email', 'role']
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
      role: roleSelectRef
    }
    refs[firstInvalid]?.value?.focus()
    return
  }

  emit('submit', {
    email: form.email.trim().toLowerCase(),
    role: Number(form.role)
  })
}
</script>

<template>
  <dialog
    ref="dialogRef"
    class="modal modal-blur workspace-invitation-dialog"
    :closedby="loading ? 'none' : 'any'"
    :aria-labelledby="ids.title"
    :aria-describedby="ids.desc"
    @cancel="onCancelEvent"
    @close="onClose"
  >
    <div v-if="open" class="modal-content">
      <div class="modal-header">
        <h1 :id="ids.title" class="modal-title h4">Invite User</h1>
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
            Send a 24-hour signup invitation link by email. The user will receive the selected role
            once they complete registration.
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

          <div class="mb-0">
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
                  ? 'Select the workspace role assigned on signup.'
                  : 'You can assign roles below your own role level.'
              }}
            </div>
            <div v-if="fieldErrors.role" :id="ids.roleError" class="invalid-feedback d-block">
              {{ fieldErrors.role }}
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
            <i v-else class="ti ti-send icon me-2" aria-hidden="true"></i>
            Send Invitation
          </button>
        </div>
      </form>
    </div>
  </dialog>
</template>

<style scoped>
.workspace-invitation-dialog {
  inset: 0;
  margin: auto;
  padding: 0;
  border: 0;
  background: transparent;
  width: min(var(--modal-width, 480px), calc(100vw - 2rem));
  height: fit-content;
  max-width: none;
  max-height: calc(100dvh - 2rem);
  overflow: visible;
}

.workspace-invitation-dialog[open] {
  display: block;
}

.workspace-invitation-dialog:modal {
  overscroll-behavior: contain;
}

.workspace-invitation-dialog::backdrop {
  overflow: hidden;
  overscroll-behavior: contain;
}
</style>
