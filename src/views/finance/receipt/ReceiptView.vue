<script setup>
import AlertBanner from '@/components/AlertBanner.vue'
import ConfirmDialog from '@/components/ConfirmDialog.vue'
import CardHeader from '@/components/card/CardHeader.vue'
import ReceiptFileBadge from '@/components/receipt/ReceiptFileBadge.vue'
import ReceiptFilePreview from '@/components/receipt/ReceiptFilePreview.vue'
import ReceiptProcessorBadge from '@/components/receipt/ReceiptProcessorBadge.vue'
import ReceiptRetryDialog from '@/components/receipt/ReceiptRetryDialog.vue'
import ReceiptStatusBadge from '@/components/receipt/ReceiptStatusBadge.vue'
import UserProfileLink from '@/components/user/UserProfileLink.vue'
import { formatDate } from '@/utils/date.js'
import {
  formatMimeType,
  getReceiptProcessor,
  RECEIPT_STATUS_DONE,
  RECEIPT_STATUS_FAILED,
  RECEIPT_STATUS_PENDING,
  RECEIPT_STATUS_PROCESSING
} from '@/utils/receipt.js'
import { computed, inject, onBeforeUnmount, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'

const receiptApi = inject('receiptApi')
const route = useRoute()
const router = useRouter()

const receiptId = computed(() => route.params.receipt || null)
const receipt = ref(null)
const loading = ref(false)
const refreshing = ref(false)
const loadError = ref(null)
const actionError = ref(null)
const actionNotice = ref(null)
const deleteDialogOpen = ref(false)
const deleting = ref(false)
const retryDialogOpen = ref(false)
const retrying = ref(false)
const copied = ref(false)

let requestSequence = 0
let copyResetTimeout = null

const isInProgress = computed(
  () =>
    receipt.value?.status === RECEIPT_STATUS_PENDING ||
    receipt.value?.status === RECEIPT_STATUS_PROCESSING
)

const isFailed = computed(() => receipt.value?.status === RECEIPT_STATUS_FAILED)
const isDone = computed(() => receipt.value?.status === RECEIPT_STATUS_DONE)

const title = computed(() => receipt.value?.fileName || 'Receipt Details')

const loadReceipt = async (id = receiptId.value, { silent = false } = {}) => {
  if (!id) return
  const currentRequest = ++requestSequence

  if (silent) {
    refreshing.value = true
  } else {
    loading.value = true
  }
  loadError.value = null
  actionError.value = null
  actionNotice.value = null

  try {
    const response = await receiptApi.get(`/v1/receipts/${id}`)
    if (currentRequest !== requestSequence) return
    receipt.value = response.data?.data ?? response.data
  } catch (e) {
    if (currentRequest !== requestSequence) return
    if (!silent) {
      receipt.value = null
      loadError.value = e.response?.data?.message || 'Failed to load receipt.'
    } else {
      actionError.value = e.response?.data?.message || 'Failed to refresh receipt.'
    }
  } finally {
    if (currentRequest === requestSequence) {
      loading.value = false
      refreshing.value = false
    }
  }
}

watch(
  receiptId,
  (id) => {
    requestSequence += 1
    loadError.value = null
    actionError.value = null
    actionNotice.value = null
    retryDialogOpen.value = false
    copied.value = false
    if (id) {
      receipt.value = null
      loadReceipt(id)
    }
  },
  { immediate: true }
)

onBeforeUnmount(() => {
  if (copyResetTimeout) {
    clearTimeout(copyResetTimeout)
  }
})

const onCopyRawData = async () => {
  const text = receipt.value?.rawData
  if (!text) return

  try {
    await navigator.clipboard.writeText(text)
    copied.value = true
    if (copyResetTimeout) {
      clearTimeout(copyResetTimeout)
    }
    copyResetTimeout = setTimeout(() => {
      copied.value = false
    }, 2000)
  } catch {
    actionError.value = 'Unable to copy extracted text to clipboard.'
  }
}

const onConfirmRetry = async ({ processor }) => {
  if (!receiptId.value) return
  retrying.value = true
  actionError.value = null
  actionNotice.value = null

  try {
    const params = processor ? { processor } : undefined
    const response = await receiptApi.post(`/v1/receipts/${receiptId.value}/retry`, null, {
      params
    })
    receipt.value = response.data?.data ?? response.data
    retryDialogOpen.value = false
    const processorLabel = getReceiptProcessor(processor || receipt.value?.processor).label
    actionNotice.value = `Extraction retry queued using ${processorLabel}. Click Refresh to check progress.`
  } catch (e) {
    retryDialogOpen.value = false
    actionError.value = e.response?.data?.message || 'Failed to retry receipt extraction.'
  } finally {
    retrying.value = false
  }
}

const onConfirmDelete = async () => {
  if (!receiptId.value) return
  deleting.value = true
  actionError.value = null
  actionNotice.value = null

  try {
    await receiptApi.delete(`/v1/receipts/${receiptId.value}`)
    deleteDialogOpen.value = false
    const fileName = receipt.value?.fileName
    await router.push({
      name: 'receipts',
      state: {
        notice: fileName
          ? `Receipt "${fileName}" deleted successfully.`
          : 'Receipt deleted successfully.'
      }
    })
  } catch (e) {
    deleteDialogOpen.value = false
    actionError.value = e.response?.data?.message || 'Failed to delete receipt.'
  } finally {
    deleting.value = false
  }
}
</script>

<template>
  <div class="receipt-view">
    <div class="card">
      <CardHeader
        :title="title"
        subtitle="Inspect receipt metadata, processing status, and extracted text"
      >
        <RouterLink :to="{ name: 'receipts' }" class="btn">
          <i class="fa-solid fa-arrow-left me-2" aria-hidden="true"></i> Back
        </RouterLink>
        <button
          v-if="receipt && !loading && !loadError && isFailed"
          type="button"
          class="btn btn-primary"
          :disabled="retrying || refreshing || deleting"
          @click="retryDialogOpen = true"
        >
          <span
            v-if="retrying"
            class="spinner-border spinner-border-sm me-2"
            role="status"
            aria-hidden="true"
          ></span>
          <i v-else class="ti ti-rotate-clockwise icon me-2" aria-hidden="true"></i>
          Retry Extraction
        </button>
        <button
          v-if="receipt && !loading && !loadError"
          type="button"
          class="btn btn-outline-secondary"
          :disabled="refreshing || deleting || retrying"
          @click="loadReceipt(receiptId, { silent: true })"
        >
          <span
            v-if="refreshing"
            class="spinner-border spinner-border-sm me-2"
            role="status"
            aria-hidden="true"
          ></span>
          <i v-else class="ti ti-refresh icon me-2" aria-hidden="true"></i>
          Refresh
        </button>
        <button
          v-if="receipt && !loading && !loadError"
          type="button"
          class="btn btn-outline-danger"
          :disabled="deleting || retrying"
          @click="deleteDialogOpen = true"
        >
          <i class="fa-solid fa-trash me-2" aria-hidden="true"></i> Delete
        </button>
      </CardHeader>

      <div class="card-body">
        <div v-if="loading" class="text-center py-5">
          <div class="spinner-border text-primary mb-2" role="status">
            <span class="visually-hidden">Loading receipt...</span>
          </div>
          <div class="text-secondary">Loading receipt...</div>
        </div>

        <div v-else-if="loadError" class="alert alert-danger mb-0" role="alert">
          <div class="d-flex align-items-center justify-content-between flex-wrap gap-2">
            <div>
              <i class="fa-solid fa-circle-exclamation me-2" aria-hidden="true"></i>
              {{ loadError }}
            </div>
            <div class="btn-list">
              <button
                type="button"
                class="btn btn-sm btn-outline-danger"
                @click="loadReceipt(receiptId)"
              >
                Reload
              </button>
              <RouterLink :to="{ name: 'receipts' }" class="btn btn-sm btn-secondary">
                Back to Receipts
              </RouterLink>
            </div>
          </div>
        </div>

        <template v-else-if="receipt">
          <AlertBanner
            v-if="actionNotice"
            variant="success"
            :message="actionNotice"
            dismissible
            dismiss-label="Dismiss notification"
            @dismiss="actionNotice = null"
          />

          <AlertBanner
            v-if="actionError"
            variant="danger"
            :message="actionError"
            dismissible
            dismiss-label="Dismiss error"
            @dismiss="actionError = null"
          />

          <AlertBanner v-if="isFailed" variant="danger">
            <strong>Processing failed:</strong>
            {{ receipt.error || 'An error occurred while extracting text from this receipt.' }}
          </AlertBanner>

          <AlertBanner v-else-if="isInProgress" variant="info">
            This receipt is currently
            {{ receipt.status === RECEIPT_STATUS_PROCESSING ? 'being processed' : 'queued for processing' }}.
            Click <strong>Refresh</strong> to check for extracted text.
          </AlertBanner>

          <div class="datagrid mb-4">
            <div class="datagrid-item">
              <div class="datagrid-title">File</div>
              <div class="datagrid-content d-flex align-items-center gap-2">
                <ReceiptFileBadge :mime-type="receipt.mimeType" />
                <span class="fw-medium text-break">{{ receipt.fileName }}</span>
              </div>
            </div>

            <div class="datagrid-item">
              <div class="datagrid-title">Status</div>
              <div class="datagrid-content">
                <ReceiptStatusBadge :status="receipt.status" />
              </div>
            </div>

            <div class="datagrid-item">
              <div class="datagrid-title">Processor</div>
              <div class="datagrid-content">
                <ReceiptProcessorBadge :processor="receipt.processor" full-label />
              </div>
            </div>

            <div class="datagrid-item">
              <div class="datagrid-title">File Type</div>
              <div class="datagrid-content">
                <span class="badge bg-secondary-lt me-2">{{ formatMimeType(receipt.mimeType) }}</span>
                <span class="text-secondary small">{{ receipt.mimeType }}</span>
              </div>
            </div>

            <div class="datagrid-item">
              <div class="datagrid-title">Processed At</div>
              <div class="datagrid-content">
                {{ formatDate(receipt.processedAt) }}
              </div>
            </div>

            <div class="datagrid-item">
              <div class="datagrid-title">Storage Path</div>
              <div class="datagrid-content">
                <code class="text-break">{{ receipt.filePath || '—' }}</code>
              </div>
            </div>
          </div>

          <div class="row g-4">
            <div class="col-lg-6">
              <ReceiptFilePreview
                :receipt-id="receipt.id"
                :file-name="receipt.fileName"
                :mime-type="receipt.mimeType"
              />
            </div>

            <div class="col-lg-6">
              <section aria-label="Extracted text">
                <div class="d-flex align-items-center justify-content-between flex-wrap gap-2 mb-2">
                  <h4 class="subheader mb-0">Extracted Text</h4>
                  <button
                    v-if="receipt.rawData"
                    type="button"
                    class="btn btn-sm btn-outline-secondary"
                    @click="onCopyRawData"
                  >
                    <i
                      class="icon icon-inline me-1"
                      :class="copied ? 'ti ti-check text-success' : 'ti ti-copy'"
                      aria-hidden="true"
                    ></i>
                    {{ copied ? 'Copied' : 'Copy Text' }}
                  </button>
                </div>

                <pre
                  v-if="receipt.rawData"
                  class="receipt-raw-data p-3 mb-0 bg-body-tertiary border rounded"
                >{{ receipt.rawData }}</pre>

                <div
                  v-else
                  class="border rounded p-4 text-center text-secondary bg-body-tertiary"
                >
                  <template v-if="isInProgress">
                    Extracted text will appear here once processing completes.
                  </template>
                  <template v-else-if="isFailed">
                    No extracted text is available because processing failed.
                  </template>
                  <template v-else-if="isDone">
                    No text was extracted from this receipt.
                  </template>
                  <template v-else>
                    No extracted text available.
                  </template>
                </div>
              </section>
            </div>
          </div>
        </template>
      </div>

      <div
        v-if="
          receipt &&
          !loading &&
          !loadError &&
          (receipt.createdBy || receipt.createdAt || receipt.updatedAt)
        "
        class="card-footer text-secondary small d-flex flex-wrap gap-3 align-items-center"
      >
        <span v-if="receipt.createdBy">
          <strong>Author:</strong> <UserProfileLink :user="receipt.createdBy" />
        </span>
        <span v-if="receipt.createdAt">
          <strong>Uploaded:</strong> {{ formatDate(receipt.createdAt) }}
        </span>
        <span v-if="receipt.updatedAt">
          <strong>Updated:</strong> {{ formatDate(receipt.updatedAt) }}
        </span>
      </div>
    </div>

    <ReceiptRetryDialog
      v-model:open="retryDialogOpen"
      :receipt="receipt"
      :loading="retrying"
      @confirm="onConfirmRetry"
    />

    <ConfirmDialog
      v-model:open="deleteDialogOpen"
      title="Delete receipt"
      confirm-label="Delete"
      variant="danger"
      :loading="deleting"
      @confirm="onConfirmDelete"
    >
      Are you sure you want to delete
      <strong v-if="receipt?.fileName">{{ receipt.fileName }}</strong>
      <template v-else>this receipt</template>? This action cannot be undone.
    </ConfirmDialog>
  </div>
</template>

<style scoped>
.receipt-raw-data {
  white-space: pre-wrap;
  word-break: break-word;
  max-height: 28rem;
  overflow-y: auto;
  font-size: 0.875rem;
  line-height: 1.5;
}
</style>
