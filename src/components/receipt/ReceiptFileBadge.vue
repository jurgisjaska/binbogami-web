<script setup>
import { formatMimeType, getReceiptFileVisual } from '@/utils/receipt.js'
import { computed } from 'vue'

const props = defineProps({
  mimeType: {
    type: String,
    default: ''
  },
  size: {
    type: String,
    default: 'sm',
    validator: (value) => ['sm', 'md', 'lg'].includes(value)
  }
})

const visual = computed(() => getReceiptFileVisual(props.mimeType))
const sizeClass = computed(() => (props.size === 'md' ? '' : `avatar-${props.size}`))
const title = computed(() => formatMimeType(props.mimeType))
</script>

<template>
  <span
    class="avatar"
    :class="[sizeClass, visual.avatarClass]"
    :title="title"
    aria-hidden="true"
  >
    <i class="icon" :class="visual.icon"></i>
  </span>
</template>
