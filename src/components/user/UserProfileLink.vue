<script setup>
import { formatUserName } from '@/utils/user.js'
import { computed } from 'vue'
import { RouterLink } from 'vue-router'

const props = defineProps({
  user: {
    type: [Object, String],
    default: null
  }
})

const displayName = computed(() => formatUserName(props.user))
const profileRoute = computed(() => {
  if (props.user && typeof props.user === 'object' && props.user.id) {
    return { name: 'user_profile', params: { user: props.user.id } }
  }
  return null
})
</script>

<template>
  <RouterLink v-if="profileRoute && displayName" :to="profileRoute">
    {{ displayName }}
  </RouterLink>
  <span v-else-if="displayName">{{ displayName }}</span>
  <span v-else class="text-secondary">—</span>
</template>
