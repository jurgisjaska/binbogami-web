<script setup>
import AlertBanner from '@/components/AlertBanner.vue'
import ConfirmDialog from '@/components/ConfirmDialog.vue'
import ResourceListPage from '@/components/finance/ResourceListPage.vue'
import { formatDate } from '@/utils/date.js'
import { formatUserName } from '@/utils/user.js'
import { inject, nextTick, onMounted, reactive, ref, useId } from 'vue'
import { useRoute } from 'vue-router'

const TABS = [
  { id: 'open', label: 'Open', icon: 'ti ti-book' },
  { id: 'closed', label: 'Closed', icon: 'ti ti-archive' }
]

const OPEN_QUERY_PARAMS = { status: 'active' }
const CLOSED_QUERY_PARAMS = { status: 'closed' }

const OPEN_COLUMNS = [
  { key: 'name', label: 'Name' },
  { key: 'description', label: 'Description' },
  { key: 'createdBy', label: 'Author', sortable: false },
  { key: 'createdAt', label: 'Created At', sortKey: 'created_at' }
]

const CLOSED_COLUMNS = [
  { key: 'name', label: 'Name' },
  { key: 'description', label: 'Description' },
  { key: 'createdBy', label: 'Author', sortable: false },
  { key: 'createdAt', label: 'Created At', sortKey: 'created_at' },
  { key: 'closedAt', label: 'Closed At', sortKey: 'closed_at' }
]

const OPEN_EXPORT_COLUMNS = [
  { key: 'id', label: 'ID' },
  { key: 'name', label: 'Name' },
  { key: 'description', label: 'Description' },
  { key: 'createdBy', label: 'Author', format: (value) => formatUserName(value) },
  { key: 'createdAt', label: 'Created At' }
]

const CLOSED_EXPORT_COLUMNS = [
  ...OPEN_EXPORT_COLUMNS,
  { key: 'closedAt', label: 'Closed At' }
]

const api = inject('financeApi')
const route = useRoute()

const initialTab = route.query.tab === 'closed' ? 'closed' : 'open'
const activeTab = ref(initialTab)
const openedTabs = reactive({
  open: initialTab === 'open',
  closed: initialTab === 'closed'
})
const dirtyTabs = reactive({
  open: false,
  closed: false
})
const tabTotals = reactive({
  open: null,
  closed: null
})

const idPrefix = useId()
const tabIds = {
  open: `${idPrefix}-open-tab`,
  closed: `${idPrefix}-closed-tab`
}

const tablistRef = ref(null)
const tabButtonRefs = reactive({})
const openListRef = ref(null)
const closedListRef = ref(null)

const notice = ref(null)
const error = ref(null)

const closeDialogOpen = ref(false)
const pendingCloseBook = ref(null)
const closing = ref(false)

const setTabButtonRef = (tabId, el) => {
  if (el) {
    tabButtonRefs[tabId] = el
  }
}

const panelHidden = (tabId) => {
  if (activeTab.value === tabId) return undefined
  return openedTabs[tabId] ? 'until-found' : true
}

const getListRef = (tabId) => (tabId === 'open' ? openListRef.value : closedListRef.value)

const selectTab = async (tabId) => {
  if (!TABS.some((tab) => tab.id === tabId)) return

  const alreadyOpened = openedTabs[tabId]
  activeTab.value = tabId
  openedTabs[tabId] = true

  await nextTick()
  tabButtonRefs[tabId]?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })

  if (alreadyOpened && dirtyTabs[tabId]) {
    dirtyTabs[tabId] = false
    getListRef(tabId)?.load()
  }
}

const onTabKeydown = (event) => {
  const keys = ['ArrowLeft', 'ArrowRight', 'Home', 'End']
  if (!keys.includes(event.key)) return

  const tabOrder = TABS.map((tab) => tab.id)
  const focusedIndex = tabOrder.findIndex((id) => tabButtonRefs[id] === document.activeElement)
  const currentIndex = focusedIndex >= 0 ? focusedIndex : tabOrder.indexOf(activeTab.value)
  const isRtl = tablistRef.value && getComputedStyle(tablistRef.value).direction === 'rtl'

  let nextIndex = currentIndex
  if (event.key === 'Home') {
    nextIndex = 0
  } else if (event.key === 'End') {
    nextIndex = tabOrder.length - 1
  } else if (event.key === 'ArrowRight') {
    nextIndex = (currentIndex + (isRtl ? -1 : 1) + tabOrder.length) % tabOrder.length
  } else if (event.key === 'ArrowLeft') {
    nextIndex = (currentIndex + (isRtl ? 1 : -1) + tabOrder.length) % tabOrder.length
  }

  event.preventDefault()
  tabButtonRefs[tabOrder[nextIndex]]?.focus()
}

const onChildNotice = (message) => {
  notice.value = message
  error.value = null
}

const onChildError = (message) => {
  error.value = message
}

const onTabLoaded = (tabId, { total, filtered }) => {
  if (!filtered) {
    tabTotals[tabId] = total
  }
}

const requestCloseBook = (book) => {
  pendingCloseBook.value = book
  closeDialogOpen.value = true
}

const onConfirmClose = async () => {
  if (!pendingCloseBook.value) return

  const target = pendingCloseBook.value
  closing.value = true
  error.value = null
  notice.value = null

  try {
    await api.post(`/v1/books/${target.id}/close`)
    closeDialogOpen.value = false
    pendingCloseBook.value = null

    const openList = openListRef.value
    if (openList?.items?.length === 1 && openList.metadata?.page > 1) {
      openList.metadata.page -= 1
    }

    if (openedTabs.closed) {
      dirtyTabs.closed = true
      tabTotals.closed = null
    }

    notice.value = `Book "${target.name}" closed successfully.`
    await openList?.load()
  } catch (e) {
    closeDialogOpen.value = false
    error.value = e.response?.data?.message || 'Failed to close book.'
  } finally {
    closing.value = false
  }
}

onMounted(() => {
  const stateNotice = window.history.state?.notice
  if (stateNotice) {
    notice.value = stateNotice
    const { notice: _removed, ...restState } = window.history.state
    window.history.replaceState(restState, '')
  }
})
</script>

<template>
  <div class="books-page">
    <AlertBanner
      v-if="notice"
      variant="success"
      :message="notice"
      dismissible
      dismiss-label="Dismiss notification"
      @dismiss="notice = null"
    />

    <AlertBanner
      v-if="error"
      variant="danger"
      :message="error"
      dismissible
      dismiss-label="Dismiss error"
      @dismiss="error = null"
    />

    <div class="card-tabs">
      <ul
        ref="tablistRef"
        class="nav nav-tabs books-tablist"
        role="tablist"
        focusgroup="tablist nomemory"
        aria-label="Books"
        @keydown="onTabKeydown"
      >
        <li v-for="tab in TABS" :key="tab.id" class="nav-item" role="presentation">
          <button
            :id="tabIds[tab.id]"
            :ref="(el) => setTabButtonRef(tab.id, el)"
            type="button"
            class="nav-link books-tab"
            :class="{ active: activeTab === tab.id }"
            role="tab"
            :aria-selected="activeTab === tab.id ? 'true' : 'false'"
            :focusgroupstart="activeTab === tab.id ? '' : undefined"
            :tabindex="activeTab === tab.id ? 0 : -1"
            @click="selectTab(tab.id)"
          >
            <i :class="[tab.icon, 'icon me-2']" aria-hidden="true"></i>
            <span>{{ tab.label }}</span>
            <span
              v-if="tabTotals[tab.id] !== null"
              class="badge ms-2"
              :class="activeTab === tab.id ? 'bg-primary-lt' : 'bg-secondary-lt'"
            >
              {{ tabTotals[tab.id] }}
            </span>
          </button>
        </li>
      </ul>

      <div class="tab-content">
        <div
          role="tabpanel"
          :aria-labelledby="tabIds.open"
          :hidden="panelHidden('open')"
          @beforematch="selectTab('open')"
        >
          <ResourceListPage
            v-if="openedTabs.open"
            ref="openListRef"
            endpoint="/v1/books"
            :query-params="OPEN_QUERY_PARAMS"
            title="Open Books"
            singular="book"
            plural="books"
            create-label="Create Book"
            create-route-name="book_create"
            edit-route-name="book"
            edit-route-param="book"
            :columns="OPEN_COLUMNS"
            :export-columns="OPEN_EXPORT_COLUMNS"
            export-filename="open-books"
            card-class="books books-open"
            empty-message="No open books found yet."
            :inline-alerts="false"
            @notice="onChildNotice"
            @error="onChildError"
            @loaded="onTabLoaded('open', $event)"
          >
            <template #description="{ value }">
              <span
                class="text-secondary d-inline-block text-truncate book-description"
                :title="value"
              >
                {{ value || '—' }}
              </span>
            </template>
            <template #row-actions="{ row }">
              <button
                type="button"
                class="btn btn-sm btn-icon btn-outline-warning"
                :aria-label="`Close ${row.name}`"
                title="Close"
                @click="requestCloseBook(row)"
              >
                <i class="fa-solid fa-box-archive" aria-hidden="true"></i>
              </button>
            </template>
          </ResourceListPage>
        </div>

        <div
          role="tabpanel"
          :aria-labelledby="tabIds.closed"
          :hidden="panelHidden('closed')"
          @beforematch="selectTab('closed')"
        >
          <ResourceListPage
            v-if="openedTabs.closed"
            ref="closedListRef"
            endpoint="/v1/books"
            :query-params="CLOSED_QUERY_PARAMS"
            title="Closed Books"
            singular="book"
            plural="books"
            create-label="Create Book"
            create-route-name="book_create"
            edit-route-name="book"
            edit-route-param="book"
            :columns="CLOSED_COLUMNS"
            :export-columns="CLOSED_EXPORT_COLUMNS"
            export-filename="closed-books"
            card-class="books books-closed"
            empty-message="No closed books found yet."
            :show-create="false"
            :inline-alerts="false"
            @notice="onChildNotice"
            @error="onChildError"
            @loaded="onTabLoaded('closed', $event)"
          >
            <template #description="{ value }">
              <span
                class="text-secondary d-inline-block text-truncate book-description"
                :title="value"
              >
                {{ value || '—' }}
              </span>
            </template>
            <template #closedAt="{ value }">
              <span class="text-secondary">
                {{ formatDate(value) }}
              </span>
            </template>
          </ResourceListPage>
        </div>
      </div>
    </div>

    <ConfirmDialog
      v-model:open="closeDialogOpen"
      title="Close book"
      confirm-label="Close Book"
      variant="warning"
      :loading="closing"
      @confirm="onConfirmClose"
    >
      Are you sure you want to close <strong>{{ pendingCloseBook?.name }}</strong>? Closed books are
      moved to the Closed tab and cannot be reopened.
    </ConfirmDialog>
  </div>
</template>

<style scoped>
.books-tablist {
  flex-wrap: nowrap;
  overflow-x: auto;
}

.books-tablist .nav-item {
  flex: none;
}

.books-tab {
  position: relative;
}

.books-tab[aria-selected='true']::after {
  content: '';
  position: absolute;
  inset: 0 0 auto;
  border-block-start: 2px solid var(--tblr-primary);
  border-start-start-radius: inherit;
  border-start-end-radius: inherit;
}

.book-description {
  max-width: 22rem;
}
</style>
