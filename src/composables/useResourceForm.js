import { computed, inject, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

const capitalize = (text) => (text ? text.charAt(0).toUpperCase() + text.slice(1) : '')

export function useResourceForm({
  endpoint,
  routeParam,
  listRouteName,
  singular,
  defaultData,
  apiKey = 'financeApi'
}) {
  const api = inject(apiKey)
  const route = useRoute()
  const router = useRouter()

  const singularLabel = capitalize(singular)

  const itemId = computed(() => route.params[routeParam] || null)
  const isEditMode = computed(() => Boolean(itemId.value))

  const item = ref(defaultData())
  const loading = ref(false)
  const loadError = ref(null)
  const submitting = ref(false)
  const submitError = ref(null)

  const deleteDialogOpen = ref(false)
  const deleting = ref(false)

  const loadItem = async (id = itemId.value) => {
    if (!id) return
    loading.value = true
    loadError.value = null
    submitError.value = null

    try {
      const response = await api.get(`${endpoint}/${id}`)
      const data = response.data?.data ?? response.data
      item.value = {
        ...defaultData(),
        ...data
      }
    } catch (e) {
      loadError.value = e.response?.data?.message || `Failed to load ${singular}.`
    } finally {
      loading.value = false
    }
  }

  watch(
    itemId,
    (id) => {
      submitError.value = null
      loadError.value = null
      if (id) {
        loadItem(id)
      } else {
        loading.value = false
        item.value = defaultData()
      }
    },
    { immediate: true }
  )

  const onSubmit = async (payload) => {
    submitting.value = true
    submitError.value = null

    try {
      if (isEditMode.value) {
        await api.put(`${endpoint}/${itemId.value}`, payload)
        await router.push({
          name: listRouteName,
          state: { notice: `${singularLabel} "${payload.name}" updated successfully.` }
        })
      } else {
        await api.post(endpoint, payload)
        await router.push({
          name: listRouteName,
          state: { notice: `${singularLabel} "${payload.name}" created successfully.` }
        })
      }
    } catch (e) {
      submitError.value =
        e.response?.data?.message ||
        `Failed to ${isEditMode.value ? 'update' : 'create'} ${singular}.`
    } finally {
      submitting.value = false
    }
  }

  const onCancel = () => {
    router.push({ name: listRouteName })
  }

  const onConfirmDelete = async () => {
    if (!itemId.value) return
    deleting.value = true
    submitError.value = null

    try {
      await api.delete(`${endpoint}/${itemId.value}`)
      deleteDialogOpen.value = false
      const deletedName = item.value.name || singularLabel
      await router.push({
        name: listRouteName,
        state: { notice: `${singularLabel} "${deletedName}" deleted successfully.` }
      })
    } catch (e) {
      deleteDialogOpen.value = false
      submitError.value = e.response?.data?.message || `Failed to delete ${singular}.`
    } finally {
      deleting.value = false
    }
  }

  return {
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
  }
}
