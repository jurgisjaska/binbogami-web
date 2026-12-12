<script setup>
const props = defineProps({
  rows: {
    type: Array,
    required: true
  },
  map: {
    type: Object,
    required: true
  },
  selectedIds: {
    type: Array,
    default: null
  },
  cellClasses: {
    type: Object,
    default: () => ({})
  }
})

const emit = defineEmits(['toggle-select'])

const isSelected = (id) => Array.isArray(props.selectedIds) && props.selectedIds.includes(id)
const onToggle = (id, checked) => {
  emit('toggle-select', id, checked)
}
</script>

<template>
  <tbody class="table-body">
    <slot v-if="rows.length === 0 && $slots.empty" name="empty" />
    <tr v-for="row in rows" :key="row.id" :class="{ 'table-active': isSelected(row.id) }">
      <td>
        <input
          class="form-check-input m-0 align-middle table-selectable-check"
          type="checkbox"
          :value="row.id"
          :checked="isSelected(row.id)"
          :aria-label="`Select ${row.name || row.fileName || row.description || 'item'}`"
          @change="onToggle(row.id, $event.target.checked)"
        />
      </td>
      <slot name="prepend" :row="row" />
      <template v-for="(value, key) in map" :key="key">
        <td v-if="key !== 'id'" :class="cellClasses[key]">
          <slot :name="key" :row="row" :value="row[key]">
            {{ row[key] }}
          </slot>
        </td>
      </template>
      <slot name="append" :row="row">
        <td></td>
      </slot>
    </tr>
  </tbody>
</template>
