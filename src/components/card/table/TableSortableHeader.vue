<script setup>
import { computed } from 'vue'

const props = defineProps({
  field: {
    type: String,
    required: true
  },
  label: {
    type: String,
    required: true
  },
  sort: {
    type: String,
    default: null
  },
  order: {
    type: String,
    default: null
  }
})

const emit = defineEmits(['sort'])

const isActive = computed(() => props.sort === props.field)
const sortClass = computed(() => (isActive.value ? props.order : ''))
const ariaSort = computed(() => {
  if (!isActive.value) return 'none'
  return props.order === 'asc' ? 'ascending' : 'descending'
})
</script>

<template>
  <th scope="col" :aria-sort="ariaSort">
    <button
      type="button"
      class="table-sort d-flex justify-content-between"
      :class="sortClass"
      @click="emit('sort', field)"
    >
      {{ label }}
    </button>
  </th>
</template>
