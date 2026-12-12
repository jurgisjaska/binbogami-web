<script setup>
import { getUserInitials, getUserRole } from '@/utils/user.js'
import { computed } from 'vue'

const SIZE_CLASSES = {
  xs: 'avatar-xs',
  sm: 'avatar-sm',
  md: 'avatar-md',
  lg: 'avatar-lg',
  xl: 'avatar-xl'
}

const props = defineProps({
  user: {
    type: Object,
    default: null
  },
  size: {
    type: String,
    default: 'md',
    validator: (value) => ['xs', 'sm', 'md', 'lg', 'xl'].includes(value)
  },
  rounded: {
    type: Boolean,
    default: false
  }
})

const initials = computed(() => getUserInitials(props.user))
const toneClass = computed(() =>
  props.user?.role ? getUserRole(props.user.role).badgeClass : 'bg-primary-lt'
)
const avatarClasses = computed(() => [
  'avatar',
  SIZE_CLASSES[props.size] || 'avatar-md',
  toneClass.value,
  { 'rounded-circle': props.rounded }
])
</script>

<template>
  <span :class="avatarClasses" aria-hidden="true">
    {{ initials }}
  </span>
</template>
