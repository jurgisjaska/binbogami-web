<script setup>
import CategoryForm from '@/components/category/CategoryForm.vue'
import ResourceFormPage from '@/components/finance/ResourceFormPage.vue'

const DEFAULT_CATEGORY = () => ({
  name: '',
  description: '',
  color: '#206bc4',
  icon: 'fa-solid fa-tag'
})
</script>

<template>
  <ResourceFormPage
    endpoint="/v1/categories"
    route-param="category"
    list-route-name="categories"
    singular="category"
    plural-label="Categories"
    :default-data="DEFAULT_CATEGORY"
    create-title="Create Category"
    edit-title="Edit Category"
    create-subtitle="Add a new category to organize your finance entries"
    edit-subtitle="Update category details, color, and icon"
    create-submit-label="Create Category"
    page-class="category-view"
  >
    <template #default="{ item, submitLabel, submitting, error, onSubmit, onCancel }">
      <CategoryForm
        :initial-data="item"
        :submit-label="submitLabel"
        :submitting="submitting"
        :error="error"
        @submit="onSubmit"
        @cancel="onCancel"
      />
    </template>
  </ResourceFormPage>
</template>
