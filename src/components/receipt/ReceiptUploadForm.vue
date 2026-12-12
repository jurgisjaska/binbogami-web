<script setup>
import AlertBanner from '@/components/AlertBanner.vue'
import FormActions from '@/components/forms/FormActions.vue'
import ReceiptFileBadge from '@/components/receipt/ReceiptFileBadge.vue'
import {
  formatFileSize,
  formatMimeType,
  isReceiptImageMime,
  RECEIPT_FILE_ACCEPT,
  RECEIPT_PROCESSORS,
  validateReceiptFile
} from '@/utils/receipt.js'
import { computed, onBeforeUnmount, reactive, ref, useId } from 'vue'

const props = defineProps({
  submitting: {
    type: Boolean,
    default: false
  },
  uploadProgress: {
    type: Number,
    default: null
  },
  error: {
    type: String,
    default: null
  }
})

const emit = defineEmits(['submit', 'cancel'])

const fileInputRef = ref(null)

const idPrefix = useId()
const ids = {
  file: `${idPrefix}-file`,
  fileHint: `${idPrefix}-file-hint`,
  fileError: `${idPrefix}-file-error`,
  progress: `${idPrefix}-progress`
}

const form = reactive({
  processor: 'ocr'
})

const selectedFile = ref(null)
const previewUrl = ref(null)
const isDragging = ref(false)
const fileError = ref(null)
const submitted = ref(false)

const revokePreviewUrl = () => {
  if (previewUrl.value) {
    URL.revokeObjectURL(previewUrl.value)
    previewUrl.value = null
  }
}

onBeforeUnmount(() => {
  revokePreviewUrl()
})

const isImagePreview = computed(
  () => Boolean(selectedFile.value) && isReceiptImageMime(selectedFile.value.type) && Boolean(previewUrl.value)
)

const displayFileError = computed(() => {
  if (fileError.value) return fileError.value
  if (submitted.value && !selectedFile.value) {
    return 'Please select a receipt image or PDF file.'
  }
  return null
})

const uploadProgressLabel = computed(() => {
  if (props.uploadProgress === null || props.uploadProgress === undefined) {
    return 'Uploading receipt...'
  }
  if (props.uploadProgress >= 100) {
    return 'Processing upload...'
  }
  return `Uploading receipt (${props.uploadProgress}%)...`
})

const selectFile = (file) => {
  if (!file) return

  const validationError = validateReceiptFile(file)
  if (validationError) {
    revokePreviewUrl()
    selectedFile.value = null
    fileError.value = validationError
    if (fileInputRef.value) {
      fileInputRef.value.value = ''
    }
    return
  }

  revokePreviewUrl()
  selectedFile.value = file
  fileError.value = null

  if (isReceiptImageMime(file.type)) {
    previewUrl.value = URL.createObjectURL(file)
  }
}

const onFileChange = (event) => {
  const file = event.target.files?.[0]
  if (file) {
    selectFile(file)
  }
}

const onClearFile = () => {
  revokePreviewUrl()
  selectedFile.value = null
  fileError.value = null
  if (fileInputRef.value) {
    fileInputRef.value.value = ''
  }
}

const onTriggerBrowse = () => {
  if (props.submitting) return
  fileInputRef.value?.click()
}

let dragCounter = 0

const onDragEnter = () => {
  if (props.submitting) return
  dragCounter += 1
  isDragging.value = true
}

const onDragOver = () => {
  if (props.submitting) return
  isDragging.value = true
}

const onDragLeave = () => {
  dragCounter = Math.max(0, dragCounter - 1)
  if (dragCounter === 0) {
    isDragging.value = false
  }
}

const onDrop = (event) => {
  dragCounter = 0
  isDragging.value = false
  if (props.submitting) return

  const file = event.dataTransfer?.files?.[0]
  if (file) {
    selectFile(file)
  }
}

const onSubmit = () => {
  if (props.submitting) return

  submitted.value = true
  const validationError = validateReceiptFile(selectedFile.value)
  if (validationError) {
    fileError.value = validationError
    fileInputRef.value?.focus()
    return
  }

  emit('submit', {
    file: selectedFile.value,
    processor: form.processor
  })
}
</script>

<template>
  <form class="receipt-upload-form" novalidate @submit.prevent="onSubmit">
    <AlertBanner v-if="error" variant="danger" :message="error" />

    <div class="mb-4">
      <label :for="ids.file" class="form-label required">Receipt File</label>

      <div
        class="receipt-dropzone border rounded-2 p-4 text-center"
        :class="{
          'receipt-dropzone--active border-primary bg-primary-lt': isDragging,
          'border-danger': Boolean(displayFileError),
          'opacity-75': submitting
        }"
        @dragenter.prevent="onDragEnter"
        @dragover.prevent="onDragOver"
        @dragleave.prevent="onDragLeave"
        @drop.prevent="onDrop"
      >
        <input
          :id="ids.file"
          ref="fileInputRef"
          name="file"
          type="file"
          class="visually-hidden"
          :accept="RECEIPT_FILE_ACCEPT"
          required
          :disabled="submitting"
          :aria-invalid="displayFileError ? 'true' : 'false'"
          :aria-describedby="displayFileError ? `${ids.fileHint} ${ids.fileError}` : ids.fileHint"
          @change="onFileChange"
        />

        <template v-if="!selectedFile">
          <div class="mb-2">
            <span class="avatar avatar-lg bg-primary-lt text-primary">
              <i class="ti ti-cloud-upload icon" aria-hidden="true"></i>
            </span>
          </div>
          <div class="fw-medium mb-1">Drag and drop your receipt here</div>
          <div class="text-secondary small mb-3">or browse from your device</div>
          <button
            type="button"
            class="btn btn-outline-primary"
            :disabled="submitting"
            @click="onTriggerBrowse"
          >
            <i class="ti ti-upload icon me-2" aria-hidden="true"></i>
            Choose File
          </button>
        </template>

        <div
          v-else
          class="receipt-selected-file d-flex flex-column flex-sm-row align-items-center gap-3 text-start"
        >
          <div class="receipt-preview-media flex-shrink-0">
            <img
              v-if="isImagePreview"
              :src="previewUrl"
              :alt="`Preview of ${selectedFile.name}`"
              class="receipt-preview-image rounded border"
            />
            <ReceiptFileBadge v-else :mime-type="selectedFile.type" size="lg" />
          </div>

          <div class="flex-fill min-w-0">
            <div class="fw-medium text-truncate" :title="selectedFile.name">
              {{ selectedFile.name }}
            </div>
            <div class="d-flex flex-wrap align-items-center gap-2 mt-1 text-secondary small">
              <span class="badge bg-secondary-lt">{{ formatMimeType(selectedFile.type) }}</span>
              <span>{{ formatFileSize(selectedFile.size) }}</span>
            </div>
          </div>

          <div class="btn-list flex-shrink-0">
            <button
              type="button"
              class="btn btn-sm btn-outline-secondary"
              :disabled="submitting"
              @click="onTriggerBrowse"
            >
              Change
            </button>
            <button
              type="button"
              class="btn btn-sm btn-outline-danger"
              :disabled="submitting"
              @click="onClearFile"
            >
              Remove
            </button>
          </div>
        </div>
      </div>

      <div :id="ids.fileHint" class="form-hint">
        Accepted formats: JPEG, PNG, WebP, GIF, BMP, or PDF. Maximum file size: 20 MB.
      </div>
      <div
        v-if="displayFileError"
        :id="ids.fileError"
        class="invalid-feedback d-block"
        role="alert"
      >
        <i class="fa-solid fa-circle-exclamation me-1" aria-hidden="true"></i>
        {{ displayFileError }}
      </div>
    </div>

    <fieldset class="mb-4 border-0 p-0">
      <legend class="form-label required mb-2">Processing Engine</legend>
      <div class="form-selectgroup form-selectgroup-boxes row g-3">
        <div
          v-for="option in RECEIPT_PROCESSORS"
          :key="option.value"
          class="col-12 col-md-6 d-flex"
        >
          <label class="form-selectgroup-item flex-fill">
            <input
              v-model="form.processor"
              type="radio"
              name="processor"
              :value="option.value"
              class="form-selectgroup-input"
              :disabled="submitting"
            />
            <span class="form-selectgroup-label d-flex align-items-start p-3 h-100">
              <span class="me-3 mt-1">
                <span class="form-selectgroup-check"></span>
              </span>
              <span class="form-selectgroup-label-content text-start">
                <span class="form-selectgroup-title strong mb-1 d-flex align-items-center gap-2">
                  <i class="icon icon-inline" :class="option.icon" aria-hidden="true"></i>
                  <span>{{ option.label }}</span>
                </span>
                <span class="d-block text-secondary small">{{ option.description }}</span>
              </span>
            </span>
          </label>
        </div>
      </div>
    </fieldset>

    <div v-if="submitting" class="mb-4">
      <div class="d-flex justify-content-between align-items-center small mb-2">
        <label :for="ids.progress" class="form-label mb-0">{{ uploadProgressLabel }}</label>
        <span
          v-if="uploadProgress !== null"
          class="text-secondary receipt-progress-percent"
          role="status"
          aria-live="polite"
        >
          {{ uploadProgress }}%
        </span>
      </div>
      <progress
        :id="ids.progress"
        class="receipt-upload-progress w-100"
        :value="uploadProgress !== null ? uploadProgress : undefined"
        max="100"
      ></progress>
    </div>

    <FormActions
      submit-label="Upload Receipt"
      :submitting="submitting"
      @cancel="emit('cancel')"
    />
  </form>
</template>

<style scoped>
.receipt-dropzone {
  border-style: dashed !important;
  border-width: 2px !important;
  transition: border-color 0.15s ease, background-color 0.15s ease;
}

.receipt-dropzone:has(input:focus-visible) {
  outline: 2px solid var(--tblr-primary);
  outline-offset: 2px;
}

.receipt-preview-image {
  width: 4.5rem;
  height: 4.5rem;
  object-fit: cover;
  display: block;
}

.receipt-progress-percent {
  font-variant-numeric: tabular-nums;
}

.receipt-upload-progress {
  appearance: none;
  border: 0 solid;
  overflow: clip;
  display: block;
  height: 0.5rem;
  border-radius: 1e5px;
  background: var(--tblr-bg-surface-secondary, #e6e7e9);
  container-type: inline-size;
  --progress-bar-indeterminate-size: 30%;
  --progress-bar-indeterminate-animation-duration: 1.5s;
}

@media (prefers-reduced-motion: reduce) {
  .receipt-upload-progress {
    --progress-bar-indeterminate-animation-duration: 10s;
  }
}

.receipt-upload-progress:indeterminate {
  --progress-bar-animation: receipt-progress-indeterminate
    var(--progress-bar-indeterminate-animation-duration) infinite linear;
}

.receipt-upload-progress:dir(rtl):indeterminate {
  --progress-bar-animation: receipt-progress-indeterminate
    var(--progress-bar-indeterminate-animation-duration) infinite linear reverse;
}

.receipt-upload-progress::-webkit-progress-bar {
  background: transparent;
}

.receipt-upload-progress::-webkit-progress-value {
  background: var(--tblr-primary, #206bc4);
  border-radius: 1e5px;
  transition: inline-size 0.2s ease;
  animation: var(--progress-bar-animation, revert-rule);
}

.receipt-upload-progress::-moz-progress-bar {
  background: var(--tblr-primary, #206bc4);
  border-radius: 1e5px;
  transition: inline-size 0.2s ease;
  animation: var(--progress-bar-animation, revert-rule);
}

@keyframes receipt-progress-indeterminate {
  from,
  to {
    inline-size: var(--progress-bar-indeterminate-size);
    margin-right: auto;
  }
  from {
    translate: -100%;
  }
  to {
    translate: 100cqi;
  }
}
</style>
