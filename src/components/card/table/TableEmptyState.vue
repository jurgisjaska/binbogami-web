<script setup>
import { RouterLink } from 'vue-router'

defineProps({
  colspan: {
    type: Number,
    required: true
  },
  loading: {
    type: Boolean,
    default: false
  },
  searchQuery: {
    type: String,
    default: ''
  },
  plural: {
    type: String,
    required: true
  },
  createLabel: {
    type: String,
    required: true
  },
  createIcon: {
    type: String,
    default: 'fa fa-plus'
  },
  createTo: {
    type: [String, Object],
    required: true
  },
  emptyMessage: {
    type: String,
    default: ''
  },
  showCreate: {
    type: Boolean,
    default: true
  }
})

const emit = defineEmits(['clear-search'])
</script>

<template>
  <tr>
    <td :colspan="colspan" class="text-center py-5 text-secondary">
      <template v-if="loading">
        <div class="spinner-border spinner-border-sm text-primary me-2" role="status">
          <span class="visually-hidden">Loading {{ plural }}...</span>
        </div>
        Loading {{ plural }}...
      </template>
      <template v-else-if="searchQuery">
        <div class="mb-2">No {{ plural }} match "{{ searchQuery }}".</div>
        <button
          type="button"
          class="btn btn-sm btn-outline-secondary"
          @click="emit('clear-search')"
        >
          Clear search
        </button>
      </template>
      <template v-else>
        <div class="mb-2">{{ emptyMessage || `No ${plural} found yet.` }}</div>
        <RouterLink v-if="showCreate" :to="createTo" class="btn btn-sm btn-primary">
          <i :class="`${createIcon} me-1`" aria-hidden="true"></i> {{ createLabel }}
        </RouterLink>
      </template>
    </td>
  </tr>
</template>
