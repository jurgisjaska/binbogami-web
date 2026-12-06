<script setup>
import { useId } from 'vue'

defineProps({
  caption: {
    type: String,
    default: ''
  },
  fixedLayout: {
    type: Boolean,
    default: false
  },
  minWidth: {
    type: String,
    default: ''
  }
})

const captionId = useId()
</script>

<template>
  <div
    class="table-responsive"
    :tabindex="caption ? 0 : undefined"
    :role="caption ? 'region' : undefined"
    :aria-labelledby="caption ? captionId : undefined"
  >
    <table
      class="table table-selectable card-table table-vcenter text-nowrap datatable"
      :class="{ 'table-fixed-layout': fixedLayout }"
      :style="minWidth ? { minInlineSize: minWidth } : undefined"
    >
      <caption v-if="caption" :id="captionId" class="visually-hidden">
        {{ caption }}
      </caption>
      <slot name="colgroup" />
      <slot />
    </table>
  </div>
</template>

<style scoped>
.table-responsive {
  overflow-y: hidden;
}

.table-fixed-layout {
  table-layout: fixed;
  width: 100%;
}

.table-fixed-layout :deep(td:not(:first-child):not(:last-child)) {
  overflow: hidden;
  text-overflow: ellipsis;
}
</style>
