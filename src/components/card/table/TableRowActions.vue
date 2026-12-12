<script setup>
import { RouterLink } from 'vue-router'

defineProps({
  editTo: {
    type: [String, Object],
    required: true
  },
  itemName: {
    type: String,
    default: 'item'
  },
  editLabel: {
    type: String,
    default: 'Edit'
  },
  editIcon: {
    type: String,
    default: 'fa-solid fa-pen-to-square'
  }
})

const emit = defineEmits(['delete'])
</script>

<template>
  <td class="text-end">
    <div class="btn-list flex-nowrap justify-content-end">
      <slot name="prepend" />
      <RouterLink
        :to="editTo"
        class="btn btn-sm btn-icon btn-outline-secondary"
        :aria-label="`${editLabel} ${itemName}`"
        :title="editLabel"
      >
        <i :class="editIcon" aria-hidden="true"></i>
      </RouterLink>
      <slot name="between" />
      <button
        type="button"
        class="btn btn-sm btn-icon btn-outline-danger"
        :aria-label="`Delete ${itemName}`"
        title="Delete"
        @click="emit('delete')"
      >
        <i class="fa-solid fa-trash" aria-hidden="true"></i>
      </button>
    </div>
  </td>
</template>
