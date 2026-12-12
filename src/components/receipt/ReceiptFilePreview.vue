<script setup>
import ReceiptFileBadge from '@/components/receipt/ReceiptFileBadge.vue'
import { formatMimeType, isReceiptImageMime, isReceiptPdfMime } from '@/utils/receipt.js'
import { computed, inject, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue'

const props = defineProps({
  receiptId: {
    type: String,
    required: true
  },
  fileName: {
    type: String,
    default: ''
  },
  mimeType: {
    type: String,
    default: ''
  }
})

const receiptApi = inject('receiptApi')

const fileUrl = ref(null)
const detectedMimeType = ref('')
const loading = ref(false)
const error = ref(null)

const lightboxRef = ref(null)
const closeLightboxBtnRef = ref(null)
const lightboxTitleId = useId()

let requestSequence = 0
let pressedOutside = false

const effectiveMimeType = computed(() => detectedMimeType.value || props.mimeType || '')
const isImage = computed(() => isReceiptImageMime(effectiveMimeType.value))
const isPdf = computed(() => isReceiptPdfMime(effectiveMimeType.value))
const displayFileName = computed(() => props.fileName || 'receipt')

const revokeFileUrl = () => {
  if (fileUrl.value) {
    URL.revokeObjectURL(fileUrl.value)
    fileUrl.value = null
  }
}

const extractBlobErrorMessage = async (responseData) => {
  if (!responseData) return null
  if (typeof responseData === 'object' && !(responseData instanceof Blob)) {
    return responseData.message || null
  }
  if (responseData instanceof Blob) {
    try {
      const text = await responseData.text()
      const parsed = JSON.parse(text)
      return parsed?.message || null
    } catch {
      return null
    }
  }
  return null
}

const loadFile = async (id = props.receiptId) => {
  if (!id) return
  const currentRequest = ++requestSequence

  loading.value = true
  error.value = null
  revokeFileUrl()

  try {
    const response = await receiptApi.get(`/v1/receipts/${id}/file`, {
      responseType: 'blob'
    })
    if (currentRequest !== requestSequence) return

    const headerContentType = (response.headers?.['content-type'] || '').split(';')[0].trim()
    const rawBlob = response.data
    const blobType =
      rawBlob?.type && rawBlob.type !== 'application/octet-stream'
        ? rawBlob.type
        : headerContentType && headerContentType !== 'application/octet-stream'
          ? headerContentType
          : props.mimeType || rawBlob?.type || 'application/octet-stream'

    detectedMimeType.value = blobType
    const typedBlob =
      rawBlob instanceof Blob && rawBlob.type === blobType
        ? rawBlob
        : new Blob([rawBlob], { type: blobType })

    fileUrl.value = URL.createObjectURL(typedBlob)
  } catch (e) {
    if (currentRequest !== requestSequence) return
    const message = await extractBlobErrorMessage(e.response?.data)
    error.value = message || 'Failed to load original receipt file.'
  } finally {
    if (currentRequest === requestSequence) {
      loading.value = false
    }
  }
}

watch(
  () => props.receiptId,
  (id) => {
    requestSequence += 1
    detectedMimeType.value = ''
    error.value = null
    revokeFileUrl()
    if (lightboxRef.value?.open) {
      lightboxRef.value.close()
    }
    if (id) {
      loadFile(id)
    }
  },
  { immediate: true }
)

const openLightbox = () => {
  const dialog = lightboxRef.value
  if (!dialog || !fileUrl.value || !isImage.value || dialog.open) return
  dialog.showModal()
  closeLightboxBtnRef.value?.focus()
}

const closeLightbox = () => {
  const dialog = lightboxRef.value
  if (dialog?.open) {
    dialog.close()
  }
}

const onLightboxClose = () => {
  if (lightboxRef.value) {
    lightboxRef.value.returnValue = ''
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

const onPointerDown = (event) => {
  const dialog = lightboxRef.value
  if (!dialog) return
  pressedOutside = isOutsideDialog(event, dialog)
}

const onPointerUp = (event) => {
  const dialog = lightboxRef.value
  if (!dialog) return
  if (pressedOutside && isOutsideDialog(event, dialog)) {
    dialog.close()
  }
  pressedOutside = false
}

onMounted(() => {
  const dialog = lightboxRef.value
  if (dialog && !('closedBy' in HTMLDialogElement.prototype)) {
    dialog.addEventListener('pointerdown', onPointerDown)
    dialog.addEventListener('pointerup', onPointerUp)
  }
})

onBeforeUnmount(() => {
  requestSequence += 1
  revokeFileUrl()
  const dialog = lightboxRef.value
  if (dialog && !('closedBy' in HTMLDialogElement.prototype)) {
    dialog.removeEventListener('pointerdown', onPointerDown)
    dialog.removeEventListener('pointerup', onPointerUp)
  }
})
</script>

<template>
  <section class="receipt-file-preview" aria-label="Original receipt file">
    <div class="d-flex align-items-center justify-content-between flex-wrap gap-2 mb-2">
      <h4 class="subheader mb-0">Original File</h4>
      <div v-if="fileUrl && !loading && !error" class="btn-list">
        <button
          v-if="isImage"
          type="button"
          class="btn btn-sm btn-outline-secondary"
          @click="openLightbox"
        >
          <i class="ti ti-zoom-in icon icon-inline me-1" aria-hidden="true"></i>
          Full Size
        </button>
        <a
          :href="fileUrl"
          target="_blank"
          rel="noopener noreferrer"
          class="btn btn-sm btn-outline-secondary"
        >
          <i class="ti ti-external-link icon icon-inline me-1" aria-hidden="true"></i>
          Open
        </a>
        <a
          :href="fileUrl"
          :download="displayFileName"
          class="btn btn-sm btn-outline-secondary"
        >
          <i class="ti ti-download icon icon-inline me-1" aria-hidden="true"></i>
          Download
        </a>
      </div>
    </div>

    <div
      v-if="loading"
      class="receipt-file-placeholder border rounded p-5 text-center text-secondary bg-body-tertiary"
    >
      <div class="spinner-border text-primary mb-2" role="status">
        <span class="visually-hidden">Loading receipt file...</span>
      </div>
      <div>Loading receipt file...</div>
    </div>

    <div v-else-if="error" class="alert alert-danger mb-0" role="alert">
      <div class="d-flex align-items-center justify-content-between flex-wrap gap-2">
        <div>
          <i class="fa-solid fa-circle-exclamation me-2" aria-hidden="true"></i>
          {{ error }}
        </div>
        <button type="button" class="btn btn-sm btn-outline-danger" @click="loadFile(receiptId)">
          <i class="ti ti-refresh icon icon-inline me-1" aria-hidden="true"></i>
          Reload File
        </button>
      </div>
    </div>

    <template v-else-if="fileUrl">
      <div
        v-if="isImage"
        class="receipt-image-container border rounded bg-body-tertiary p-2 text-center"
      >
        <button
          type="button"
          class="receipt-image-trigger btn p-0 border-0 bg-transparent w-100"
          :aria-label="`View full-size image of ${displayFileName}`"
          @click="openLightbox"
        >
          <img
            :src="fileUrl"
            :alt="displayFileName"
            class="receipt-preview-img rounded img-fluid"
          />
        </button>
      </div>

      <div v-else-if="isPdf" class="receipt-pdf-container">
        <iframe
          :src="fileUrl"
          :title="`PDF preview of ${displayFileName}`"
          class="receipt-pdf-frame border rounded w-100 bg-body-tertiary"
        ></iframe>
        <div class="form-hint mt-2">
          If the PDF does not display inline in your browser, use <strong>Open</strong> or
          <strong>Download</strong> above.
        </div>
      </div>

      <div
        v-else
        class="border rounded p-4 text-center text-secondary bg-body-tertiary d-flex flex-column align-items-center gap-2"
      >
        <ReceiptFileBadge :mime-type="effectiveMimeType" size="lg" />
        <div class="fw-medium text-body text-break">{{ displayFileName }}</div>
        <div class="small">
          Inline preview is not available for {{ formatMimeType(effectiveMimeType) }} files.
        </div>
      </div>
    </template>

    <dialog
      ref="lightboxRef"
      class="modal modal-blur receipt-lightbox"
      closedby="any"
      :aria-labelledby="lightboxTitleId"
      @close="onLightboxClose"
    >
      <div class="modal-content">
        <div class="modal-header">
          <h1 :id="lightboxTitleId" class="modal-title h4 text-truncate me-3">
            {{ displayFileName }}
          </h1>
          <div class="btn-list ms-auto me-2 flex-nowrap">
            <a
              v-if="fileUrl"
              :href="fileUrl"
              target="_blank"
              rel="noopener noreferrer"
              class="btn btn-sm btn-outline-secondary"
            >
              <i class="ti ti-external-link icon icon-inline me-1" aria-hidden="true"></i>
              Open
            </a>
            <a
              v-if="fileUrl"
              :href="fileUrl"
              :download="displayFileName"
              class="btn btn-sm btn-outline-secondary"
            >
              <i class="ti ti-download icon icon-inline me-1" aria-hidden="true"></i>
              Download
            </a>
          </div>
          <button
            ref="closeLightboxBtnRef"
            type="button"
            class="btn-close"
            aria-label="Close preview"
            autofocus
            @click="closeLightbox"
          ></button>
        </div>
        <div class="modal-body receipt-lightbox-body text-center bg-body-tertiary">
          <img
            v-if="fileUrl && isImage"
            :src="fileUrl"
            :alt="displayFileName"
            class="receipt-lightbox-img rounded"
          />
        </div>
      </div>
    </dialog>
  </section>
</template>

<style scoped>
.receipt-image-trigger {
  cursor: zoom-in;
  display: flex;
  justify-content: center;
  align-items: center;
}

.receipt-image-trigger:focus-visible {
  outline: 2px solid var(--tblr-primary);
  outline-offset: 2px;
}

.receipt-preview-img {
  max-height: 28rem;
  width: auto;
  max-width: 100%;
  object-fit: contain;
  display: block;
}

.receipt-pdf-frame {
  height: 32rem;
  display: block;
}

.receipt-lightbox {
  inset: 0;
  margin: auto;
  padding: 0;
  border: 0;
  background: transparent;
  width: min(1100px, calc(100vw - 2rem));
  height: fit-content;
  max-width: none;
  max-height: calc(100dvh - 2rem);
  overflow: visible;
}

.receipt-lightbox[open] {
  display: block;
}

.receipt-lightbox:modal {
  overscroll-behavior: contain;
}

.receipt-lightbox::backdrop {
  overflow: hidden;
  overscroll-behavior: contain;
}

.receipt-lightbox-body {
  max-height: calc(100dvh - 8rem);
  overflow: auto;
}

.receipt-lightbox-img {
  max-width: 100%;
  height: auto;
  display: inline-block;
}
</style>
