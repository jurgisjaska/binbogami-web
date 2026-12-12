<script setup>
import AlertBanner from '@/components/AlertBanner.vue'
import ResourceListPage from '@/components/finance/ResourceListPage.vue'
import ReceiptFileBadge from '@/components/receipt/ReceiptFileBadge.vue'
import ReceiptProcessorBadge from '@/components/receipt/ReceiptProcessorBadge.vue'
import ReceiptRetryDialog from '@/components/receipt/ReceiptRetryDialog.vue'
import ReceiptStatusBadge from '@/components/receipt/ReceiptStatusBadge.vue'
import { formatDate } from '@/utils/date.js'
import {
  formatMimeType,
  getReceiptProcessor,
  getReceiptStatus,
  RECEIPT_STATUS_FAILED
} from '@/utils/receipt.js'
import { formatUserName } from '@/utils/user.js'
import { inject, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'

const COLUMNS = [
  { key: 'fileName', label: 'File Name', sortKey: 'file_name' },
  { key: 'mimeType', label: 'Type', sortKey: 'mime_type', width: '5.5rem' },
  { key: 'processor', label: 'Processor', sortKey: 'processor', width: '6.5rem' },
  { key: 'status', label: 'Status', sortKey: 'status', width: '8rem' },
  { key: 'createdBy', label: 'Author', sortable: false, width: '9rem' },
  { key: 'processedAt', label: 'Processed At', sortKey: 'processed_at', width: '9.25rem' },
  { key: 'createdAt', label: 'Created At', sortKey: 'created_at', width: '9.25rem' }
]

const EXPORT_COLUMNS = [
  { key: 'id', label: 'ID' },
  { key: 'fileName', label: 'File Name' },
  { key: 'mimeType', label: 'MIME Type' },
  { key: 'processor', label: 'Processor', format: (value) => getReceiptProcessor(value).label },
  { key: 'status', label: 'Status', format: (value) => getReceiptStatus(value).label },
  { key: 'createdBy', label: 'Author', format: (value) => formatUserName(value) },
  { key: 'processedAt', label: 'Processed At' },
  { key: 'createdAt', label: 'Created At' },
  { key: 'error', label: 'Error' }
]

const receiptApi = inject('receiptApi')
const listRef = ref(null)

const notice = ref(null)
const error = ref(null)

const retryDialogOpen = ref(false)
const pendingRetryReceipt = ref(null)
const retrying = ref(false)

const getReceiptLabel = (row) => row?.fileName || ''

const onChildNotice = (message) => {
  notice.value = message
  error.value = null
}

const onChildError = (message) => {
  error.value = message
}

const requestRetry = (receipt) => {
  pendingRetryReceipt.value = receipt
  retryDialogOpen.value = true
}

const onConfirmRetry = async ({ processor }) => {
  if (!pendingRetryReceipt.value) return

  const target = pendingRetryReceipt.value
  retrying.value = true
  error.value = null
  notice.value = null

  try {
    const params = processor ? { processor } : undefined
    await receiptApi.post(`/v1/receipts/${target.id}/retry`, null, { params })
    retryDialogOpen.value = false
    pendingRetryReceipt.value = null

    const label = getReceiptLabel(target)
    const processorLabel = getReceiptProcessor(processor || target.processor).label
    notice.value = label
      ? `Extraction retry queued for "${label}" using ${processorLabel}.`
      : `Extraction retry queued using ${processorLabel}.`
    await listRef.value?.load()
  } catch (e) {
    retryDialogOpen.value = false
    error.value = e.response?.data?.message || 'Failed to retry receipt extraction.'
  } finally {
    retrying.value = false
  }
}

onMounted(() => {
  const stateNotice = window.history.state?.notice
  if (stateNotice) {
    notice.value = stateNotice
    const { notice: _removed, ...restState } = window.history.state
    window.history.replaceState(restState, '')
  }
})
</script>

<template>
  <div class="receipts-page">
    <AlertBanner
      v-if="notice"
      variant="success"
      :message="notice"
      dismissible
      dismiss-label="Dismiss notification"
      @dismiss="notice = null"
    />

    <AlertBanner
      v-if="error"
      variant="danger"
      :message="error"
      dismissible
      dismiss-label="Dismiss error"
      @dismiss="error = null"
    />

    <ResourceListPage
      ref="listRef"
      api-key="receiptApi"
      endpoint="/v1/receipts"
      title="Receipts"
      singular="receipt"
      plural="receipts"
      create-label="Upload Receipt"
      create-icon="fa-solid fa-upload"
      create-route-name="receipt_upload"
      edit-route-name="receipt"
      edit-route-param="receipt"
      edit-label="View"
      edit-icon="fa-solid fa-eye"
      :columns="COLUMNS"
      :export-columns="EXPORT_COLUMNS"
      export-filename="receipts"
      :item-label="getReceiptLabel"
      fixed-layout
      table-min-width="1040px"
      select-column-width="3.25rem"
      actions-column-width="8.25rem"
      card-class="receipts"
      :inline-alerts="false"
      @notice="onChildNotice"
      @error="onChildError"
    >
      <template #prepend="{ row }">
        <td class="w-1">
          <ReceiptFileBadge :mime-type="row.mimeType" />
        </td>
      </template>

      <template #fileName="{ row, value }">
        <RouterLink
          :to="{ name: 'receipt', params: { receipt: row.id } }"
          class="text-reset fw-medium d-block text-truncate"
          :title="value || undefined"
        >
          {{ value || 'Untitled receipt' }}
        </RouterLink>
      </template>

      <template #mimeType="{ value }">
        <span class="badge bg-secondary-lt" :title="value || undefined">
          {{ formatMimeType(value) }}
        </span>
      </template>

      <template #processor="{ value }">
        <ReceiptProcessorBadge :processor="value" />
      </template>

      <template #status="{ value }">
        <ReceiptStatusBadge :status="value" />
      </template>

      <template #processedAt="{ value }">
        <span class="text-secondary">
          {{ formatDate(value) }}
        </span>
      </template>

      <template #row-actions="{ row }">
        <button
          v-if="row.status === RECEIPT_STATUS_FAILED"
          type="button"
          class="btn btn-sm btn-icon btn-outline-primary"
          :aria-label="`Retry extraction for ${getReceiptLabel(row) || 'receipt'}`"
          title="Retry Extraction"
          @click="requestRetry(row)"
        >
          <i class="ti ti-rotate-clockwise" aria-hidden="true"></i>
        </button>
      </template>
    </ResourceListPage>

    <ReceiptRetryDialog
      v-model:open="retryDialogOpen"
      :receipt="pendingRetryReceipt"
      :loading="retrying"
      @confirm="onConfirmRetry"
    />
  </div>
</template>

<style scoped>
.receipts-page :deep(.receipts .card-table) {
  --tblr-table-cell-padding-x: 0.5rem;
  --tblr-table-th-padding-x: 0.5rem;
}
</style>
