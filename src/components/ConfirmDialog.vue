<script setup>
import { computed, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue'

const VARIANT_ICONS = {
  danger: 'ti ti-alert-triangle',
  warning: 'ti ti-alert-circle',
  primary: 'ti ti-info-circle'
}

const props = defineProps({
  open: {
    type: Boolean,
    default: false
  },
  title: {
    type: String,
    default: 'Are you sure?'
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

const iconClass = computed(() => VARIANT_ICONS[props.variant] || VARIANT_ICONS.danger)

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
    class="modal modal-blur modal-sm confirm-dialog"
    :closedby="loading ? 'none' : 'any'"
    :aria-labelledby="titleId"
    :aria-describedby="descId"
    @cancel="onCancelEvent"
    @close="onClose"
  >
    <div class="modal-content">
      <button
        type="button"
        class="btn-close"
        aria-label="Close"
        :disabled="loading"
        @click="onDismiss"
      ></button>
      <div class="modal-status" :class="`bg-${variant}`"></div>
      <div class="modal-body text-center py-4">
        <i
          class="icon mb-2 icon-lg"
          :class="[iconClass, `text-${variant}`]"
          aria-hidden="true"
        ></i>
        <h1 :id="titleId" class="h3 mb-2">{{ title }}</h1>
        <div :id="descId" class="text-secondary">
          <slot>{{ message }}</slot>
        </div>
      </div>
      <div class="modal-footer">
        <div class="w-100">
          <div class="row">
            <div class="col">
              <button
                ref="cancelBtnRef"
                type="button"
                class="btn w-100"
                autofocus
                :disabled="loading"
                @click="onDismiss"
              >
                {{ cancelLabel }}
              </button>
            </div>
            <div class="col">
              <button
                type="button"
                class="btn w-100"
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
        </div>
      </div>
    </div>
  </dialog>
</template>

<style scoped>
.confirm-dialog {
  inset: 0;
  margin: auto;
  padding: 0;
  border: 0;
  background: transparent;
  width: min(var(--modal-width, 380px), calc(100vw - 2rem));
  height: fit-content;
  max-width: none;
  max-height: calc(100dvh - 2rem);
  overflow: visible;
}

.confirm-dialog[open] {
  display: block;
}

.confirm-dialog:modal {
  overscroll-behavior: contain;
}

.confirm-dialog::backdrop {
  overflow: hidden;
  overscroll-behavior: contain;
}
</style>
