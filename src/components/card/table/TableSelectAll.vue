<script setup>
import { ref, watchEffect } from 'vue'

const props = defineProps({
  checked: {
    type: Boolean,
    default: false
  },
  indeterminate: {
    type: Boolean,
    default: false
  },
  disabled: {
    type: Boolean,
    default: false
  },
  ariaLabel: {
    type: String,
    default: 'Select all items'
  }
})

const emit = defineEmits(['change'])

const inputRef = ref(null)

watchEffect(() => {
  if (inputRef.value) {
    inputRef.value.indeterminate = props.indeterminate
  }
})
</script>

<template>
  <input
    ref="inputRef"
    type="checkbox"
    class="form-check-input m-0 align-middle"
    :aria-label="ariaLabel"
    :checked="checked"
    :disabled="disabled"
    @change="emit('change', $event.target.checked)"
  />
</template>
