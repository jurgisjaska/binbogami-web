<script setup>
import ResourceListPage from '@/components/finance/ResourceListPage.vue'
import ReceiptFileBadge from '@/components/receipt/ReceiptFileBadge.vue'
import ReceiptProcessorBadge from '@/components/receipt/ReceiptProcessorBadge.vue'
import ReceiptStatusBadge from '@/components/receipt/ReceiptStatusBadge.vue'
import { formatDate } from '@/utils/date.js'
import { formatMimeType, getReceiptProcessor, getReceiptStatus } from '@/utils/receipt.js'
import { formatUserName } from '@/utils/user.js'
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

const getReceiptLabel = (row) => row?.fileName || ''
</script>

<template>
  <ResourceListPage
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
    actions-column-width="6.25rem"
    page-class="receipts-page"
    card-class="receipts"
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
  </ResourceListPage>
</template>

<style scoped>
.receipts-page :deep(.receipts .card-table) {
  --tblr-table-cell-padding-x: 0.5rem;
  --tblr-table-th-padding-x: 0.5rem;
}
</style>
