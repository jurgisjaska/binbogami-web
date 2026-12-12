<script setup>
import { RECEIPT_PROCESSORS } from '@/utils/receipt.js'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue'

const VALID_PROCESSOR_VALUES = new Set(RECEIPT_PROCESSORS.map((option) => option.value))

const props = defineProps({
  open: {
    type: Boolean,
    default: false
  },
  receipt: {
    type: Object,
    default: null
  },
  loading: {
    type: Boolean,
    default: false
  }
})

const emit = defineEmits(['update:open', 'confirm', 'cancel'])

const dialogRef = ref(null)
const idPrefix = useId()
const titleId = `${idPrefix}-title`
const descId = `${idPrefix}-desc`
const radioGroupName = `${idPrefix}-processor`

const currentProcessor = computed(() => {
  const normalized = String(props.receipt?.processor || '').toLowerCase()
  return VALID_PROCESSOR_VALUES.has(normalized) ? normalized : ''
})

const selectedProcessor = ref(RECEIPT_PROCESSORS[0].value)

const resetSelectedProcessor = () => {
  selectedProcessor.value = currentProcessor.value || RECEIPT_PROCESSORS[0].value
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
  const dialog = dialogRef.value
  if (!dialog?.open) return
  const checkedRadio = dialog.querySelector('input[type="radio"]:checked')
  checkedRadio?.focus()
}

const syncOpenState = (shouldOpen) => {
  const dialog = dialogRef.value
  if (!dialog) return

  if (shouldOpen && !dialog.open) {
    resetSelectedProcessor()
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

watch(
  () => props.receipt,
  () => {
    if (props.open) {
      resetSelectedProcessor()
    }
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

const onSubmit = () => {
  if (props.loading) return
  emit('confirm', { processor: selectedProcessor.value })
}
</script>

<template>
  <dialog
    ref="dialogRef"
    class="modal modal-blur receipt-retry-dialog"
    :closedby="loading ? 'none' : 'any'"
    :aria-labelledby="titleId"
    :aria-describedby="descId"
    @cancel="onCancelEvent"
    @close="onClose"
  >
    <div v-if="open" class="modal-content">
      <div class="modal-header">
        <h1 :id="titleId" class="modal-title h4">Retry Extraction</h1>
        <button
          type="button"
          class="btn-close"
          aria-label="Close"
          :disabled="loading"
          @click="onDismiss"
        ></button>
      </div>

      <form @submit.prevent="onSubmit">
        <div class="modal-body">
          <p :id="descId" class="text-secondary mb-3">
            Re-queue text extraction for
            <strong v-if="receipt?.fileName" class="text-body text-break">{{ receipt.fileName }}</strong>
            <template v-else>this receipt</template>.
            You can retry with the same engine or switch to another processor.
          </p>

          <div
            v-if="receipt?.error"
            class="alert alert-danger py-2 px-3 mb-3 small"
            role="note"
          >
            <div class="d-flex align-items-start gap-2">
              <i class="fa-solid fa-circle-exclamation mt-1 flex-shrink-0" aria-hidden="true"></i>
              <div class="text-break">
                <strong>Last error:</strong> {{ receipt.error }}
              </div>
            </div>
          </div>

          <fieldset class="border-0 p-0 mb-0">
            <legend class="form-label required mb-2">Processing Engine</legend>
            <div class="form-selectgroup form-selectgroup-boxes d-flex flex-column gap-2">
              <label
                v-for="option in RECEIPT_PROCESSORS"
                :key="option.value"
                class="form-selectgroup-item flex-fill"
              >
                <input
                  v-model="selectedProcessor"
                  type="radio"
                  :name="radioGroupName"
                  :value="option.value"
                  class="form-selectgroup-input"
                  :disabled="loading"
                />
                <span class="form-selectgroup-label d-flex align-items-start p-3">
                  <span class="me-3 mt-1">
                    <span class="form-selectgroup-check"></span>
                  </span>
                  <span class="form-selectgroup-label-content text-start flex-fill">
                    <span class="form-selectgroup-title strong mb-1 d-flex align-items-center gap-2">
                      <i class="icon icon-inline" :class="option.icon" aria-hidden="true"></i>
                      <span>{{ option.label }}</span>
                      <span
                        v-if="option.value === currentProcessor"
                        class="badge bg-secondary-lt ms-auto"
                      >
                        Current
                      </span>
                    </span>
                    <span class="d-block text-secondary small">{{ option.description }}</span>
                  </span>
                </span>
              </label>
            </div>
          </fieldset>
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
            <i v-else class="ti ti-rotate-clockwise icon me-2" aria-hidden="true"></i>
            Retry Extraction
          </button>
        </div>
      </form>
    </div>
  </dialog>
</template>

<style scoped>
.receipt-retry-dialog {
  inset: 0;
  margin: auto;
  padding: 0;
  border: 0;
  background: transparent;
  width: min(var(--modal-width, 520px), calc(100vw - 2rem));
  height: fit-content;
  max-width: none;
  max-height: calc(100dvh - 2rem);
  overflow: visible;
}

.receipt-retry-dialog[open] {
  display: block;
}

.receipt-retry-dialog:modal {
  overscroll-behavior: contain;
}

.receipt-retry-dialog::backdrop {
  overflow: hidden;
  overscroll-behavior: contain;
}
</style>
