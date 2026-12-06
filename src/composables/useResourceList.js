import { exportRows } from '@/utils/export.js'
import { computed, inject, onMounted, ref } from 'vue'

const capitalize = (text) => (text ? text.charAt(0).toUpperCase() + text.slice(1) : '')

export function useResourceList({
  endpoint,
  singular,
  plural,
  exportColumns = [],
  exportFilename,
  defaultLimit = 25,
  apiKey = 'financeApi',
  extraParams = {},
  immediate = true,
  readHistoryNotice = true,
  getItemLabel = (item) => item?.name || ''
}) {
  const api = inject(apiKey)

  const items = ref([])
  const metadata = ref({ page: 1, pages: 1, limit: defaultLimit })
  const searchQuery = ref('')
  const sort = ref(null)
  const order = ref(null)

  const loading = ref(false)
  const loaded = ref(false)
  const error = ref(null)
  const notice = ref(null)

  const selectedIds = ref([])

  const deleteDialogOpen = ref(false)
  const deleteMode = ref('single') // 'single' | 'bulk'
  const pendingItem = ref(null)
  const deleting = ref(false)

  const singularLabel = capitalize(singular)
  const formatCount = (count) => `${count} ${count === 1 ? singular : plural}`

  const allSelected = computed(
    () => items.value.length > 0 && items.value.every((item) => selectedIds.value.includes(item.id))
  )
  const someSelected = computed(() => selectedIds.value.length > 0 && !allSelected.value)

  const subtitle = computed(() => {
    if (typeof metadata.value.total === 'number') {
      return formatCount(metadata.value.total)
    }
    return `List of ${plural}`
  })

  const deleteDialogTitle = computed(() =>
    deleteMode.value === 'bulk'
      ? `Delete ${formatCount(selectedIds.value.length)}`
      : `Delete ${singular}`
  )

  const load = async () => {
    loading.value = true
    error.value = null
    selectedIds.value = []

    const resolvedExtraParams =
      typeof extraParams === 'function' ? extraParams() || {} : extraParams || {}
    const params = {
      ...resolvedExtraParams,
      page: metadata.value.page || 1
    }
    if (metadata.value.limit) {
      params.limit = metadata.value.limit
    }
    if (searchQuery.value) {
      params.search = searchQuery.value
    }
    if (sort.value) {
      params.sort = sort.value
      params.order = order.value
    }

    try {
      const response = await api.get(endpoint, { params })
      items.value = response.data?.data || []
      metadata.value = {
        ...metadata.value,
        ...(response.data?.metadata || {})
      }
      loaded.value = true
    } catch (e) {
      error.value = e.response?.data?.message || `Failed to load ${plural}.`
    } finally {
      loading.value = false
    }
  }

  const onSearch = (query) => {
    searchQuery.value = query
    metadata.value.page = 1
    load()
  }

  const clearSearch = () => {
    searchQuery.value = ''
    metadata.value.page = 1
    load()
  }

  const onDownload = (format) => {
    const rowsToExport =
      selectedIds.value.length > 0
        ? items.value.filter((item) => selectedIds.value.includes(item.id))
        : items.value

    if (rowsToExport.length === 0) {
      return
    }

    exportRows(rowsToExport, exportColumns, format, exportFilename || plural)
  }

  const onLimitChange = (limit) => {
    metadata.value.limit = limit
    metadata.value.page = 1
    load()
  }

  const onPageChange = (page) => {
    metadata.value.page = page
    load()
  }

  const onSort = (field) => {
    if (sort.value === field) {
      order.value = order.value === 'asc' ? 'desc' : 'asc'
    } else {
      sort.value = field
      order.value = 'asc'
    }

    metadata.value.page = 1
    load()
  }

  const onToggleSelectAll = (checked) => {
    selectedIds.value = checked ? items.value.map((item) => item.id) : []
  }

  const onToggleSelectRow = (id, checked) => {
    if (checked) {
      if (!selectedIds.value.includes(id)) {
        selectedIds.value = [...selectedIds.value, id]
      }
    } else {
      selectedIds.value = selectedIds.value.filter((item) => item !== id)
    }
  }

  const clearSelection = () => {
    selectedIds.value = []
  }

  const requestDeleteSingle = (item) => {
    deleteMode.value = 'single'
    pendingItem.value = item
    deleteDialogOpen.value = true
  }

  const requestDeleteBulk = () => {
    if (selectedIds.value.length === 0) return
    deleteMode.value = 'bulk'
    pendingItem.value = null
    deleteDialogOpen.value = true
  }

  const onConfirmDelete = async () => {
    deleting.value = true
    error.value = null
    notice.value = null

    try {
      if (deleteMode.value === 'single' && pendingItem.value) {
        const target = pendingItem.value
        await api.delete(`${endpoint}/${target.id}`)
        deleteDialogOpen.value = false
        pendingItem.value = null

        if (items.value.length === 1 && metadata.value.page > 1) {
          metadata.value.page -= 1
        }
        const label = getItemLabel(target)
        notice.value = label
          ? `${singularLabel} "${label}" deleted successfully.`
          : `${singularLabel} deleted successfully.`
        await load()
      } else if (deleteMode.value === 'bulk') {
        const idsToDelete = [...selectedIds.value]
        const results = await Promise.allSettled(
          idsToDelete.map((id) => api.delete(`${endpoint}/${id}`))
        )
        const succeeded = results.filter((res) => res.status === 'fulfilled').length
        const failed = results.length - succeeded

        deleteDialogOpen.value = false

        if (succeeded === items.value.length && metadata.value.page > 1) {
          metadata.value.page -= 1
        }

        if (failed === 0) {
          notice.value = `${formatCount(succeeded)} deleted successfully.`
        } else if (succeeded > 0) {
          notice.value = `${formatCount(succeeded)} deleted.`
          error.value = `Failed to delete ${formatCount(failed)}.`
        } else {
          error.value = `Failed to delete selected ${plural}.`
        }

        await load()
      }
    } catch (e) {
      deleteDialogOpen.value = false
      error.value = e.response?.data?.message || `Failed to delete ${singular}.`
    } finally {
      deleting.value = false
    }
  }

  onMounted(() => {
    if (!readHistoryNotice) return
    const stateNotice = window.history.state?.notice
    if (stateNotice) {
      notice.value = stateNotice
      const { notice: _removed, ...restState } = window.history.state
      window.history.replaceState(restState, '')
    }
  })

  if (immediate) {
    load()
  }

  return {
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
  }
}
