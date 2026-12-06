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
  },
  align: {
    type: String,
    default: 'start'
  }
})

const emit = defineEmits(['sort'])

const isActive = computed(() => props.sort === props.field)
const sortClass = computed(() => (isActive.value ? props.order : ''))
const ariaSort = computed(() => {
  if (!isActive.value) return undefined
  return props.order === 'asc' ? 'ascending' : 'descending'
})
const buttonAlignClass = computed(() =>
  props.align === 'end' ? 'justify-content-end' : 'justify-content-between'
)
</script>

<template>
  <th scope="col" class="table-sortable-th" :aria-sort="ariaSort">
    <button
      type="button"
      class="table-sort d-flex align-items-center"
      :class="[buttonAlignClass, sortClass]"
      aria-description="Sortable"
      @click="emit('sort', field)"
    >
      {{ label }}
    </button>
  </th>
</template>

<style scoped>
th.table-sortable-th {
  padding: 0;
}

th.table-sortable-th > .table-sort {
  margin: 0;
  width: 100%;
  padding: var(--tblr-table-th-padding-y, 0.5rem) var(--tblr-table-th-padding-x, 0.75rem);
}

th.table-sortable-th:first-child > .table-sort {
  padding-inline-start: var(--tblr-card-spacer-x, 1.25rem);
}

th.table-sortable-th > .table-sort::after {
  flex-shrink: 0;
}
</style>
