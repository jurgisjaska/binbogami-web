<script setup>
import { computed } from 'vue'

const props = defineProps({
  selectedCount: {
    type: Number,
    required: true
  },
  singular: {
    type: String,
    required: true
  },
  plural: {
    type: String,
    required: true
  }
})

const emit = defineEmits(['clear', 'delete'])

const itemLabel = computed(() => (props.selectedCount === 1 ? props.singular : props.plural))
</script>

<template>
  <div
    v-if="selectedCount > 0"
    class="bulk-actions-bar px-3 py-2 border-bottom bg-body-tertiary d-flex align-items-center justify-content-between flex-wrap gap-2"
  >
    <span class="small fw-medium"> {{ selectedCount }} {{ itemLabel }} selected </span>
    <div class="btn-list">
      <button type="button" class="btn btn-sm" @click="emit('clear')">Clear selection</button>
      <button type="button" class="btn btn-sm btn-danger" @click="emit('delete')">
        <i class="fa-solid fa-trash me-1" aria-hidden="true"></i> Delete Selected
      </button>
    </div>
  </div>
</template>
