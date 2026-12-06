<script setup>
defineProps({
  submitLabel: {
    type: String,
    default: 'Save'
  },
  cancelLabel: {
    type: String,
    default: 'Cancel'
  },
  submitting: {
    type: Boolean,
    default: false
  }
})

const emit = defineEmits(['cancel'])
</script>

<template>
  <div class="d-flex justify-content-end gap-2 pt-3 border-top">
    <button type="button" class="btn" :disabled="submitting" @click="emit('cancel')">
      {{ cancelLabel }}
    </button>
    <button type="submit" class="btn btn-primary" :disabled="submitting">
      <span
        v-if="submitting"
        class="spinner-border spinner-border-sm me-2"
        role="status"
        aria-hidden="true"
      ></span>
      {{ submitLabel }}
    </button>
  </div>
</template>
