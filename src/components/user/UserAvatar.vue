<script setup>
import { useUserStore } from '@/stores/user.js'
import { getUserInitials, getUserRole } from '@/utils/user.js'
import { loadUserPictureUrl, userPictureVersion } from '@/utils/userPictureCache.js'
import { computed, inject, ref, watch } from 'vue'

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
  },
  src: {
    type: String,
    default: null
  }
})

const userApi = inject('userApi', null)
const userStore = useUserStore()

const pictureUrl = ref(null)
const imageFailed = ref(false)

let requestSequence = 0

const isCurrentUser = computed(() => {
  const signedInId = userStore.get?.id
  if (!signedInId) return false
  return !props.user?.id || props.user.id === signedInId
})

watch(
  [() => props.src, () => props.user?.id, () => props.user?.picture, userPictureVersion],
  async ([customSrc, userId, pictureKey]) => {
    const currentRequest = ++requestSequence
    imageFailed.value = false

    if (customSrc) {
      pictureUrl.value = customSrc
      return
    }

    if (!pictureKey || !userApi) {
      pictureUrl.value = null
      return
    }

    const url = await loadUserPictureUrl(userApi, {
      userId,
      pictureKey,
      isCurrentUser: isCurrentUser.value
    })
    if (currentRequest !== requestSequence) return
    pictureUrl.value = url
  },
  { immediate: true }
)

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
    <img
      v-if="pictureUrl && !imageFailed"
      :src="pictureUrl"
      alt=""
      class="user-avatar-img"
      @error="imageFailed = true"
    />
    <template v-else>{{ initials }}</template>
  </span>
</template>

<style scoped>
.user-avatar-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  border-radius: inherit;
  display: block;
}
</style>
