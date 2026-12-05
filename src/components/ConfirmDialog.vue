<script setup>
import { onBeforeUnmount, onMounted, ref, useId, watch } from 'vue'

const props = defineProps({
  open: {
    type: Boolean,
    default: false
  },
  title: {
    type: String,
    default: 'Confirm action'
  },
  message: {
    type: String,
    default: 'Are you sure you want to proceed?'
  },
  confirmLabel: {
    type: String,
    default: 'Confirm'
  },
  cancelLabel: {
    type: String,
    default: 'Cancel'
  },
  variant: {
    type: String,
    default: 'danger',
    validator: (value) => ['danger', 'warning', 'primary'].includes(value)
  },
  loading: {
    type: Boolean,
    default: false
  }
})

const emit = defineEmits(['update:open', 'confirm', 'cancel'])

const dialogRef = ref(null)
const cancelBtnRef = ref(null)
const titleId = useId()
const descId = useId()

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

const syncOpenState = (shouldOpen) => {
  const dialog = dialogRef.value
  if (!dialog) return

  if (shouldOpen && !dialog.open) {
    dialog.showModal()
    cancelBtnRef.value?.focus()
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

const onConfirm = () => {
  if (props.loading) return
  emit('confirm')
}
</script>

<template>
  <dialog
    ref="dialogRef"
    class="confirm-dialog"
    :closedby="loading ? 'none' : 'any'"
    :aria-labelledby="titleId"
    :aria-describedby="descId"
    @cancel="onCancelEvent"
    @close="onClose"
  >
    <div class="modal-content">
      <div class="modal-status" :class="`bg-${variant}`"></div>
      <div class="modal-header">
        <h1 :id="titleId" class="modal-title h4 mb-0">{{ title }}</h1>
        <button
          type="button"
          class="btn-close"
          aria-label="Close"
          :disabled="loading"
          @click="onDismiss"
        ></button>
      </div>
      <div class="modal-body">
        <p :id="descId" class="text-secondary mb-0">
          <slot>{{ message }}</slot>
        </p>
      </div>
      <div class="modal-footer">
        <button
          ref="cancelBtnRef"
          type="button"
          class="btn me-auto"
          autofocus
          :disabled="loading"
          @click="onDismiss"
        >
          {{ cancelLabel }}
        </button>
        <button
          type="button"
          class="btn"
          :class="`btn-${variant}`"
          :disabled="loading"
          @click="onConfirm"
        >
          <span
            v-if="loading"
            class="spinner-border spinner-border-sm me-2"
            role="status"
            aria-hidden="true"
          ></span>
          {{ confirmLabel }}
        </button>
      </div>
    </div>
  </dialog>
</template>

<style scoped>
.confirm-dialog {
  padding: 0;
  border: 0;
  border-radius: var(--tblr-modal-border-radius, 0.5rem);
  background: transparent;
  width: min(28rem, calc(100vw - 2rem));
  max-width: 100%;
  overflow: visible;
  box-shadow: var(--tblr-shadow-dropdown, 0 0.5rem 1.5rem rgba(0, 0, 0, 0.2));
}

.confirm-dialog:modal {
  overscroll-behavior: contain;
}

.confirm-dialog::backdrop {
  background-color: rgba(15, 23, 42, 0.5);
  backdrop-filter: blur(2px);
  overflow: hidden;
  overscroll-behavior: contain;
}

.confirm-dialog .modal-content {
  position: relative;
  overflow: hidden;
  background-color: var(--tblr-bg-surface, #ffffff);
  color: var(--tblr-body-color, inherit);
  border: 1px solid var(--tblr-border-color, rgba(0, 0, 0, 0.1));
  border-radius: var(--tblr-modal-border-radius, 0.5rem);
}

.confirm-dialog .modal-status {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 3px;
}

.confirm-dialog .modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 1rem 1.25rem;
  border-bottom: 1px solid var(--tblr-border-color, rgba(0, 0, 0, 0.1));
}

.confirm-dialog .modal-body {
  padding: 1.25rem;
}

.confirm-dialog .modal-footer {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.75rem 1.25rem;
  background-color: var(--tblr-bg-surface-secondary, rgba(0, 0, 0, 0.02));
  border-top: 1px solid var(--tblr-border-color, rgba(0, 0, 0, 0.1));
}
</style>
