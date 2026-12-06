<script setup>
import CategoryIconButton from '@/components/category/CategoryIconButton.vue'

defineProps({
  name: {
    type: String,
    default: ''
  },
  description: {
    type: String,
    default: ''
  },
  color: {
    type: String,
    default: '#206bc4'
  },
  icon: {
    type: String,
    default: 'fa-solid fa-tag'
  }
})
</script>

<template>
  <div class="category-preview card bg-body-tertiary mb-4">
    <div class="card-body py-3 d-flex align-items-center gap-3">
      <CategoryIconButton
        :name="name || 'Category preview'"
        :color="color"
        :icon="icon"
        :preview="true"
      />
      <div class="min-w-0">
        <div class="fw-semibold text-truncate">
          {{ name.trim() || 'Untitled Category' }}
        </div>
        <div class="text-secondary small text-truncate">
          {{ description.trim() || 'Live preview of how this category appears in lists' }}
        </div>
      </div>
    </div>
  </div>
</template>
