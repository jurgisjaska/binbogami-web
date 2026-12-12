<script setup>
import AlertBanner from '@/components/AlertBanner.vue'
import ConfirmDialog from '@/components/ConfirmDialog.vue'
import CardFooter from '@/components/card/CardFooter.vue'
import CardHeader from '@/components/card/CardHeader.vue'
import CardTable from '@/components/card/CardTable.vue'
import DownloadDropdown from '@/components/card/header/DownloadDropdown.vue'
import SearchInput from '@/components/card/header/SearchInput.vue'
import TableBody from '@/components/card/table/TableBody.vue'
import TableBulkActions from '@/components/card/table/TableBulkActions.vue'
import TableEmptyState from '@/components/card/table/TableEmptyState.vue'
import TableHead from '@/components/card/table/TableHead.vue'
import TableRowActions from '@/components/card/table/TableRowActions.vue'
import TableSelectAll from '@/components/card/table/TableSelectAll.vue'
import TableSortableHeader from '@/components/card/table/TableSortableHeader.vue'
import LimitSelect from '@/components/pagination/LimitSelect.vue'
import Pagination from '@/components/pagination/Pagination.vue'
import UserProfileLink from '@/components/user/UserProfileLink.vue'
import { useResourceList } from '@/composables/useResourceList.js'
import { formatDate } from '@/utils/date.js'
import { computed, useSlots, watch } from 'vue'
import { RouterLink } from 'vue-router'

const props = defineProps({
  apiKey: {
    type: String,
    default: 'financeApi'
  },
  endpoint: {
    type: String,
    required: true
  },
  title: {
    type: String,
    required: true
  },
  singular: {
    type: String,
    required: true
  },
  plural: {
    type: String,
    required: true
  },
  createLabel: {
    type: String,
    required: true
  },
  createIcon: {
    type: String,
    default: 'fa fa-plus'
  },
  createRouteName: {
    type: String,
    required: true
  },
  editRouteName: {
    type: String,
    required: true
  },
  editRouteParam: {
    type: String,
    required: true
  },
  editLabel: {
    type: String,
    default: 'Edit'
  },
  editIcon: {
    type: String,
    default: 'fa-solid fa-pen-to-square'
  },
  columns: {
    type: Array,
    required: true
  },
  exportColumns: {
    type: Array,
    default: () => []
  },
  exportFilename: {
    type: String,
    default: ''
  },
  exportFormats: {
    type: Array,
    default: () => ['csv', 'json']
  },
  pageClass: {
    type: String,
    default: ''
  },
  cardClass: {
    type: String,
    default: ''
  },
  queryParams: {
    type: Object,
    default: () => ({})
  },
  immediate: {
    type: Boolean,
    default: true
  },
  inlineAlerts: {
    type: Boolean,
    default: true
  },
  showCreate: {
    type: Boolean,
    default: true
  },
  showEmptyCreate: {
    type: Boolean,
    default: null
  },
  emptyMessage: {
    type: String,
    default: ''
  },
  itemLabel: {
    type: Function,
    default: (row) => row?.name || ''
  },
  fixedLayout: {
    type: Boolean,
    default: false
  },
  tableMinWidth: {
    type: String,
    default: ''
  },
  selectColumnWidth: {
    type: String,
    default: '3.25rem'
  },
  actionsColumnWidth: {
    type: String,
    default: '6.5rem'
  }
})

const emit = defineEmits(['notice', 'error'])

const slots = useSlots()

const {
  items,
  metadata,
  searchQuery,
  sort,
  order,
  loading,
  loaded,
  error,
  notice,
  selectedIds,
  allSelected,
  someSelected,
  subtitle,
  deleteDialogOpen,
  deleteMode,
  pendingItem,
  deleting,
  deleteDialogTitle,
  load,
  onSearch,
  clearSearch,
  onDownload,
  onLimitChange,
  onPageChange,
  onSort,
  onToggleSelectAll,
  onToggleSelectRow,
  clearSelection,
  requestDeleteSingle,
  requestDeleteBulk,
  onConfirmDelete
} = useResourceList({
  apiKey: props.apiKey,
  endpoint: props.endpoint,
  singular: props.singular,
  plural: props.plural,
  exportColumns: props.exportColumns,
  exportFilename: props.exportFilename || props.plural,
  extraParams: () => props.queryParams,
  immediate: props.immediate,
  readHistoryNotice: props.inlineAlerts,
  getItemLabel: props.itemLabel
})

watch(notice, (value) => {
  if (value) {
    emit('notice', value)
  }
})

watch(error, (value) => {
  if (value) {
    emit('error', value)
  }
})

defineExpose({
  load,
  loaded,
  metadata,
  items
})

const hasPrepend = computed(() => Boolean(slots.prepend))
const effectiveShowEmptyCreate = computed(() =>
  props.showEmptyCreate === null ? props.showCreate : props.showEmptyCreate
)
const columnMap = computed(() =>
  Object.fromEntries(props.columns.map((col) => [col.key, col.label]))
)
const cellClasses = computed(() =>
  Object.fromEntries(
    props.columns.filter((col) => col.cellClass).map((col) => [col.key, col.cellClass])
  )
)
const emptyColspan = computed(() => 2 + (hasPrepend.value ? 1 : 0) + props.columns.length)
const createTo = computed(() => ({ name: props.createRouteName }))
const getEditRoute = (row) => ({
  name: props.editRouteName,
  params: { [props.editRouteParam]: row.id }
})
const resolveItemLabel = (row) => (row ? props.itemLabel(row) || '' : '')
const pendingItemLabel = computed(() => resolveItemLabel(pendingItem.value))
</script>

<template>
  <div :class="pageClass">
    <AlertBanner
      v-if="inlineAlerts && notice"
      variant="success"
      :message="notice"
      dismissible
      dismiss-label="Dismiss notification"
      @dismiss="notice = null"
    />

    <AlertBanner
      v-if="inlineAlerts && error"
      variant="danger"
      :message="error"
      dismissible
      dismiss-label="Dismiss error"
      @dismiss="error = null"
    />

    <div class="card" :class="cardClass">
      <CardHeader :title="title" :subtitle="subtitle">
        <SearchInput v-model="searchQuery" @search="onSearch" />
        <DownloadDropdown
          v-if="exportColumns.length > 0"
          :formats="exportFormats"
          :disabled="items.length === 0"
          @download="onDownload"
        />
        <RouterLink v-if="showCreate" class="btn btn-primary" :to="createTo">
          <i :class="`${createIcon} me-2`" aria-hidden="true"></i> {{ createLabel }}
        </RouterLink>
      </CardHeader>

      <TableBulkActions
        :selected-count="selectedIds.length"
        :singular="singular"
        :plural="plural"
        @clear="clearSelection"
        @delete="requestDeleteBulk"
      />

      <CardTable :caption="title" :fixed-layout="fixedLayout" :min-width="tableMinWidth">
        <template v-if="fixedLayout" #colgroup>
          <colgroup>
            <col :style="{ width: selectColumnWidth }" />
            <col v-if="hasPrepend" style="width: 3.5rem" />
            <col
              v-for="col in columns"
              :key="col.key"
              :style="col.width ? { width: col.width } : undefined"
            />
            <col :style="{ width: actionsColumnWidth }" />
          </colgroup>
        </template>
        <TableHead>
          <template #select>
            <TableSelectAll
              :checked="allSelected"
              :indeterminate="someSelected"
              :disabled="items.length === 0 || loading"
              :aria-label="`Select all ${plural}`"
              @change="onToggleSelectAll"
            />
          </template>
          <th v-if="hasPrepend" class="w-1"></th>
          <template v-for="col in columns" :key="col.key">
            <TableSortableHeader
              v-if="col.sortable !== false"
              :field="col.sortKey || col.key"
              :label="col.label"
              :sort="sort"
              :order="order"
              :align="col.align || 'start'"
              :class="col.headerClass"
              @sort="onSort"
            />
            <th v-else scope="col" :class="col.headerClass">{{ col.label }}</th>
          </template>
        </TableHead>
        <TableBody
          :rows="loading ? [] : items"
          :map="columnMap"
          :selected-ids="selectedIds"
          :cell-classes="cellClasses"
          @toggle-select="onToggleSelectRow"
        >
          <template #empty>
            <TableEmptyState
              :colspan="emptyColspan"
              :loading="loading"
              :search-query="searchQuery"
              :plural="plural"
              :create-label="createLabel"
              :create-icon="createIcon"
              :create-to="createTo"
              :empty-message="emptyMessage"
              :show-create="effectiveShowEmptyCreate"
              @clear-search="clearSearch"
            />
          </template>
          <template v-if="hasPrepend" #prepend="{ row }">
            <slot name="prepend" :row="row" />
          </template>
          <template v-for="col in columns" :key="col.key" #[col.key]="{ row, value }">
            <slot :name="col.key" :row="row" :value="value">
              <RouterLink
                v-if="col.key === 'name'"
                :to="getEditRoute(row)"
                class="text-reset fw-medium"
                :class="{ 'd-block text-truncate': fixedLayout }"
                :title="fixedLayout ? row.name : undefined"
              >
                {{ row.name }}
              </RouterLink>
              <UserProfileLink
                v-else-if="col.key === 'createdBy'"
                :user="value"
                :class="{ 'd-block text-truncate': fixedLayout }"
              />
              <span v-else-if="col.key === 'createdAt'" class="text-secondary">
                {{ formatDate(value) }}
              </span>
              <template v-else>{{ value || '—' }}</template>
            </slot>
          </template>
          <template #append="{ row }">
            <TableRowActions
              :edit-to="getEditRoute(row)"
              :edit-label="editLabel"
              :edit-icon="editIcon"
              :item-name="resolveItemLabel(row) || singular"
              @delete="requestDeleteSingle(row)"
            >
              <template #between>
                <slot name="row-actions" :row="row" />
              </template>
            </TableRowActions>
          </template>
        </TableBody>
      </CardTable>

      <CardFooter>
        <div class="col-auto d-flex align-items-center">
          <LimitSelect v-model="metadata.limit" @change="onLimitChange" />
        </div>
        <div class="col-auto">
          <Pagination :page="metadata.page" :pages="metadata.pages || 1" @change="onPageChange" />
        </div>
      </CardFooter>
    </div>

    <ConfirmDialog
      v-model:open="deleteDialogOpen"
      :title="deleteDialogTitle"
      confirm-label="Delete"
      variant="danger"
      :loading="deleting"
      @confirm="onConfirmDelete"
    >
      <template v-if="deleteMode === 'bulk'">
        Are you sure you want to delete
        <strong>
          {{ selectedIds.length }}
          {{ selectedIds.length === 1 ? `selected ${singular}` : `selected ${plural}` }} </strong
        >? This action cannot be undone.
      </template>
      <template v-else>
        Are you sure you want to delete
        <strong v-if="pendingItemLabel">{{ pendingItemLabel }}</strong>
        <template v-else>this {{ singular }}</template
        >? This action cannot be undone.
      </template>
    </ConfirmDialog>
  </div>
</template>
