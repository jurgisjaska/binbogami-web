<script setup>
import ConfirmDialog from '@/components/ConfirmDialog.vue'
import CardHeader from '@/components/card/CardHeader.vue'
import UserProfileLink from '@/components/user/UserProfileLink.vue'
import { useResourceForm } from '@/composables/useResourceForm.js'
import { formatDate } from '@/utils/date.js'
import { computed, useSlots } from 'vue'
import { RouterLink } from 'vue-router'

const props = defineProps({
  endpoint: {
    type: String,
    required: true
  },
  routeParam: {
    type: String,
    required: true
  },
  listRouteName: {
    type: String,
    required: true
  },
  singular: {
    type: String,
    required: true
  },
  pluralLabel: {
    type: String,
    required: true
  },
  defaultData: {
    type: Function,
    required: true
  },
  createTitle: {
    type: String,
    required: true
  },
  editTitle: {
    type: String,
    required: true
  },
  createSubtitle: {
    type: String,
    required: true
  },
  editSubtitle: {
    type: String,
    required: true
  },
  createSubmitLabel: {
    type: String,
    required: true
  },
  editSubmitLabel: {
    type: String,
    default: 'Save Changes'
  },
  pageClass: {
    type: String,
    default: ''
  },
  itemLabel: {
    type: Function,
    default: (item) => item?.name || ''
  },
  showDelete: {
    type: Boolean,
    default: true
  }
})

const {
  itemId,
  isEditMode,
  item,
  loading,
  loadError,
  submitting,
  submitError,
  deleteDialogOpen,
  deleting,
  loadItem,
  onSubmit,
  onCancel,
  onConfirmDelete
} = useResourceForm({
  endpoint: props.endpoint,
  routeParam: props.routeParam,
  listRouteName: props.listRouteName,
  singular: props.singular,
  defaultData: props.defaultData,
  getItemLabel: props.itemLabel
})

const slots = useSlots()

const listTo = computed(() => ({ name: props.listRouteName }))
const submitLabel = computed(() =>
  isEditMode.value ? props.editSubmitLabel : props.createSubmitLabel
)
const resolvedItemLabel = computed(() => (item.value ? props.itemLabel(item.value) || '' : ''))

defineExpose({
  item,
  itemId,
  isEditMode,
  submitError,
  loadItem
})
</script>

<template>
  <div :class="pageClass">
    <div class="card">
      <CardHeader
        :title="isEditMode ? editTitle : createTitle"
        :subtitle="isEditMode ? editSubtitle : createSubtitle"
      >
        <RouterLink :to="listTo" class="btn">
          <i class="fa-solid fa-arrow-left me-2" aria-hidden="true"></i> Back
        </RouterLink>
        <slot
          name="header-actions"
          :item="item"
          :is-edit-mode="isEditMode"
          :loading="loading"
          :load-error="loadError"
          :submitting="submitting"
          :deleting="deleting"
        />
        <button
          v-if="showDelete && isEditMode && !loading && !loadError"
          type="button"
          class="btn btn-outline-danger"
          :disabled="submitting || deleting"
          @click="deleteDialogOpen = true"
        >
          <i class="fa-solid fa-trash me-2" aria-hidden="true"></i> Delete
        </button>
      </CardHeader>

      <div class="card-body">
        <div v-if="loading" class="text-center py-5">
          <div class="spinner-border text-primary mb-2" role="status">
            <span class="visually-hidden">Loading {{ singular }}...</span>
          </div>
          <div class="text-secondary">Loading {{ singular }}...</div>
        </div>

        <div v-else-if="loadError" class="alert alert-danger mb-0" role="alert">
          <div class="d-flex align-items-center justify-content-between flex-wrap gap-2">
            <div>
              <i class="fa-solid fa-circle-exclamation me-2" aria-hidden="true"></i>
              {{ loadError }}
            </div>
            <div class="btn-list">
              <button type="button" class="btn btn-sm btn-outline-danger" @click="loadItem(itemId)">
                Retry
              </button>
              <RouterLink :to="listTo" class="btn btn-sm btn-secondary">
                Back to {{ pluralLabel }}
              </RouterLink>
            </div>
          </div>
        </div>

        <slot
          v-else
          :item="item"
          :is-edit-mode="isEditMode"
          :submit-label="submitLabel"
          :submitting="submitting"
          :error="submitError"
          :on-submit="onSubmit"
          :on-cancel="onCancel"
        />
      </div>

      <div
        v-if="
          isEditMode &&
          !loading &&
          !loadError &&
          (item.createdBy || item.createdAt || item.updatedAt || Boolean(slots['footer-meta']))
        "
        class="card-footer text-secondary small d-flex flex-wrap gap-3 align-items-center"
      >
        <span v-if="item.createdBy">
          <strong>Author:</strong> <UserProfileLink :user="item.createdBy" />
        </span>
        <span v-if="item.createdAt">
          <strong>Created:</strong> {{ formatDate(item.createdAt) }}
        </span>
        <span v-if="item.updatedAt">
          <strong>Updated:</strong> {{ formatDate(item.updatedAt) }}
        </span>
        <slot name="footer-meta" :item="item" />
      </div>
    </div>

    <ConfirmDialog
      v-model:open="deleteDialogOpen"
      :title="`Delete ${singular}`"
      confirm-label="Delete"
      variant="danger"
      :loading="deleting"
      @confirm="onConfirmDelete"
    >
      Are you sure you want to delete
      <strong v-if="resolvedItemLabel">{{ resolvedItemLabel }}</strong>
      <template v-else>this {{ singular }}</template>? This action cannot be undone.
    </ConfirmDialog>
  </div>
</template>
