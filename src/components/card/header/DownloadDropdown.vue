<script setup>
import { computed } from 'vue'

const ALL_FORMATS = [
  { key: 'csv', label: 'CSV', icon: 'fa fa-file-csv' },
  { key: 'excel', label: 'Excel', icon: 'fa fa-file-excel' },
  { key: 'pdf', label: 'PDF', icon: 'fa fa-file-pdf' },
  { key: 'json', label: 'JSON', icon: 'fa fa-file-code' }
]

const props = defineProps({
  formats: {
    type: Array,
    default: () => ['csv', 'excel', 'pdf', 'json']
  },
  disabled: {
    type: Boolean,
    default: false
  }
})

const emit = defineEmits(['download'])
const availableFormats = computed(() =>
  ALL_FORMATS.filter((item) => props.formats.includes(item.key))
)

const onClick = (format) => {
  emit('download', format)
}
</script>

<template>
  <div class="dropdown">
    <button
      type="button"
      class="btn dropdown-toggle"
      data-bs-toggle="dropdown"
      aria-expanded="false"
      :disabled="disabled"
    >
      <i class="fa fa-download me-2" aria-hidden="true"></i> Download
    </button>
    <div class="dropdown-menu dropdown-menu-end">
      <button
        v-for="item in availableFormats"
        :key="item.key"
        type="button"
        class="dropdown-item"
        @click="onClick(item.key)"
      >
        <i :class="`${item.icon} me-2`" aria-hidden="true"></i> {{ item.label }}
      </button>
    </div>
  </div>
</template>
