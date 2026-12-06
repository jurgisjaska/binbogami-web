<script setup>
import { computed } from 'vue'

const VARIANT_ICONS = {
  success: 'fa-solid fa-check',
  danger: 'fa-solid fa-circle-exclamation',
  warning: 'fa-solid fa-triangle-exclamation',
  info: 'fa-solid fa-circle-info'
}

const props = defineProps({
  variant: {
    type: String,
    default: 'info',
    validator: (value) => ['success', 'danger', 'warning', 'info'].includes(value)
  },
  message: {
    type: String,
    default: ''
  },
  dismissible: {
    type: Boolean,
    default: false
  },
  dismissLabel: {
    type: String,
    default: 'Dismiss'
  }
})

const emit = defineEmits(['dismiss'])

const isStatus = computed(() => props.variant === 'success' || props.variant === 'info')
const iconClass = computed(() => VARIANT_ICONS[props.variant] || VARIANT_ICONS.info)
</script>

<template>
  <div
    class="alert"
    :class="[`alert-${variant}`, { 'alert-dismissible': dismissible }]"
    :role="isStatus ? 'status' : 'alert'"
    :aria-live="isStatus ? 'polite' : undefined"
  >
    <div class="d-flex align-items-center">
      <i :class="`${iconClass} me-2`" aria-hidden="true"></i>
      <div>
        <slot>{{ message }}</slot>
      </div>
    </div>
    <button
      v-if="dismissible"
      type="button"
      class="btn-close"
      :aria-label="dismissLabel"
      @click="emit('dismiss')"
    ></button>
  </div>
</template>
