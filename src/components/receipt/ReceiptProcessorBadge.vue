<script setup>
import { getReceiptProcessor } from '@/utils/receipt.js'
import { computed } from 'vue'

const props = defineProps({
  processor: {
    type: String,
    default: ''
  },
  fullLabel: {
    type: Boolean,
    default: false
  }
})

const processorInfo = computed(() => getReceiptProcessor(props.processor))
</script>

<template>
  <span class="badge d-inline-flex align-items-center gap-1" :class="processorInfo.badgeClass">
    <i class="icon icon-inline" :class="processorInfo.icon" aria-hidden="true"></i>
    <span>{{ fullLabel ? processorInfo.label : processorInfo.shortLabel }}</span>
  </span>
</template>
