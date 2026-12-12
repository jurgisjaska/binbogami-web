<script setup>
import { getReceiptStatus, RECEIPT_STATUS_PROCESSING } from '@/utils/receipt.js'
import { computed } from 'vue'

const props = defineProps({
  status: {
    type: Number,
    default: -1
  }
})

const statusInfo = computed(() => getReceiptStatus(props.status))
const isProcessing = computed(() => props.status === RECEIPT_STATUS_PROCESSING)
</script>

<template>
  <span class="badge d-inline-flex align-items-center gap-1" :class="statusInfo.badgeClass">
    <i
      class="icon icon-inline"
      :class="[statusInfo.icon, { 'receipt-status-spin': isProcessing }]"
      aria-hidden="true"
    ></i>
    <span>{{ statusInfo.label }}</span>
  </span>
</template>

<style scoped>
.receipt-status-spin {
  animation: receipt-spin 1.2s linear infinite;
}

@media (prefers-reduced-motion: reduce) {
  .receipt-status-spin {
    animation-duration: 6s;
  }
}

@keyframes receipt-spin {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}
</style>
