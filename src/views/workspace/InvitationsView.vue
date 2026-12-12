<script setup>
import AlertBanner from '@/components/AlertBanner.vue'
import CardFooter from '@/components/card/CardFooter.vue'
import DownloadDropdown from '@/components/card/header/DownloadDropdown.vue'
import SearchInput from '@/components/card/header/SearchInput.vue'
import TableSortableHeader from '@/components/card/table/TableSortableHeader.vue'
import ConfirmDialog from '@/components/ConfirmDialog.vue'
import LimitSelect from '@/components/pagination/LimitSelect.vue'
import Pagination from '@/components/pagination/Pagination.vue'
import CreateInvitationDialog from '@/components/workspace/CreateInvitationDialog.vue'
import { useResourceList } from '@/composables/useResourceList.js'
import { useUserStore } from '@/stores/user.js'
import { formatDate } from '@/utils/date.js'
import {
  canRevokeInvitation,
  getInvitationStatus,
  INVITATION_STATUS_FILTERS,
  isInvitationPending,
  normalizeInvitation
} from '@/utils/invitation.js'
import {
  getAssignableUserRoles,
  getUserRole,
  normalizeUser,
  USER_ROLE_DEFAULT
} from '@/utils/user.js'
import { computed, inject, nextTick, onBeforeUnmount, reactive, ref, useId } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'

const EXPORT_COLUMNS = [
  { key: 'id', label: 'ID' },
  { key: 'email', label: 'Email' },
  {
    key: 'role',
    label: 'Role',
    format: (value) => getUserRole(value ?? USER_ROLE_DEFAULT).label
  },
  {
    key: 'status',
    label: 'Status',
    format: (_value, row) => getInvitationStatus(row).label
  },
  { key: 'openedAt', label: 'Opened At' },
  { key: 'expiredAt', label: 'Expires At' },
  { key: 'createdAt', label: 'Created At' }
]

const userApi = inject('userApi')
const userStore = useUserStore()
const route = useRoute()
const router = useRouter()

const idPrefix = useId()
const tableCaptionId = `${idPrefix}-caption`
const panelId = `${idPrefix}-panel`
const tabIds = Object.fromEntries(
  INVITATION_STATUS_FILTERS.map((filter) => [filter.value, `${idPrefix}-${filter.value}-tab`])
)

const tablistRef = ref(null)
const tabButtonRefs = reactive({})

const requestedTab = typeof route.query.tab === 'string' ? route.query.tab : ''
const initialStatus = INVITATION_STATUS_FILTERS.some((filter) => filter.value === requestedTab)
  ? requestedTab
  : 'any'
const statusFilter = ref(initialStatus)

const setTabButtonRef = (statusValue, el) => {
  if (el) {
    tabButtonRefs[statusValue] = el
  }
}

const currentUser = computed(() => normalizeUser(userStore.get))
const actorRole = computed(() => Number(currentUser.value?.role || 0))
const assignableRoles = computed(() => getAssignableUserRoles(actorRole.value))

const createDialogOpen = ref(false)
const creatingInvitation = ref(false)
const createInvitationError = ref(null)

const revokeDialogOpen = ref(false)
const pendingRevoke = ref(null)
const revoking = ref(false)

const copiedInvitationId = ref(null)
const copyAnnouncement = ref('')
let copyResetTimeout = null

const {
  items,
  metadata,
  searchQuery,
  sort,
  order,
  loading,
  error,
  notice,
  subtitle,
  load,
  onSearch,
  clearSearch,
  onDownload,
  onLimitChange,
  onPageChange,
  onSort
} = useResourceList({
  endpoint: '/v1/users/invitations',
  singular: 'invitation',
  plural: 'invitations',
  apiKey: 'userApi',
  extraParams: () => (statusFilter.value !== 'any' ? { status: statusFilter.value } : {}),
  exportColumns: EXPORT_COLUMNS,
  exportFilename: 'invitations'
})

const normalizedItems = computed(() => items.value.map((item) => normalizeInvitation(item)))

const activeStatusLabel = computed(
  () =>
    INVITATION_STATUS_FILTERS.find((item) => item.value === statusFilter.value)?.label.toLowerCase() ||
    ''
)

const onStatusFilterChange = async (nextStatus) => {
  if (!INVITATION_STATUS_FILTERS.some((filter) => filter.value === nextStatus)) return
  if (statusFilter.value === nextStatus) return
  statusFilter.value = nextStatus
  metadata.value.page = 1
  await nextTick()
  tabButtonRefs[nextStatus]?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
  load()
}

const onTabKeydown = (event) => {
  const keys = ['ArrowLeft', 'ArrowRight', 'Home', 'End']
  if (!keys.includes(event.key)) return

  const tabOrder = INVITATION_STATUS_FILTERS.map((filter) => filter.value)
  const focusedIndex = tabOrder.findIndex(
    (value) => tabButtonRefs[value] === document.activeElement
  )
  const currentIndex = focusedIndex >= 0 ? focusedIndex : tabOrder.indexOf(statusFilter.value)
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

const clearFilters = () => {
  statusFilter.value = 'any'
  searchQuery.value = ''
  metadata.value.page = 1
  load()
}

const openCreateDialog = () => {
  createInvitationError.value = null
  createDialogOpen.value = true
}

const onCreateInvitation = async (payload) => {
  creatingInvitation.value = true
  createInvitationError.value = null
  error.value = null
  notice.value = null

  try {
    const response = await userApi.post('/v1/users/invitations', payload)
    const created = normalizeInvitation(response.data?.data ?? response.data)
    createDialogOpen.value = false

    const targetEmail = created?.email || payload.email
    notice.value = `Invitation sent to ${targetEmail}.`

    if (statusFilter.value !== 'any' && statusFilter.value !== 'pending') {
      statusFilter.value = 'any'
    }
    metadata.value.page = 1
    await load()
  } catch (e) {
    createInvitationError.value = e.response?.data?.message || 'Failed to send invitation.'
  } finally {
    creatingInvitation.value = false
  }
}

const requestRevoke = (invitation) => {
  pendingRevoke.value = invitation
  revokeDialogOpen.value = true
}

const onConfirmRevoke = async () => {
  const target = pendingRevoke.value
  if (!target?.id) return

  revoking.value = true
  error.value = null
  notice.value = null

  try {
    await userApi.delete(`/v1/users/invitations/${target.id}`)
    revokeDialogOpen.value = false
    pendingRevoke.value = null

    if (items.value.length === 1 && metadata.value.page > 1) {
      metadata.value.page -= 1
    }

    notice.value = `Invitation for ${target.email} revoked.`
    await load()
  } catch (e) {
    revokeDialogOpen.value = false
    error.value = e.response?.data?.message || 'Failed to revoke invitation.'
  } finally {
    revoking.value = false
  }
}

const copyInvitationLink = async (invitation) => {
  if (!invitation?.id || !navigator?.clipboard?.writeText) return

  const resolved = router.resolve({
    name: 'signup',
    params: { invitation: invitation.id }
  })
  const inviteUrl = new URL(resolved.href, window.location.origin).toString()

  try {
    await navigator.clipboard.writeText(inviteUrl)
    copiedInvitationId.value = invitation.id
    copyAnnouncement.value = `Invitation link for ${invitation.email} copied to clipboard.`
    if (copyResetTimeout) {
      clearTimeout(copyResetTimeout)
    }
    copyResetTimeout = setTimeout(() => {
      copiedInvitationId.value = null
      copyAnnouncement.value = ''
    }, 2000)
  } catch {
    copiedInvitationId.value = null
    copyAnnouncement.value = ''
  }
}

onBeforeUnmount(() => {
  if (copyResetTimeout) {
    clearTimeout(copyResetTimeout)
  }
})
</script>

<template>
  <div class="workspace-invitations-page d-flex flex-column flex-fill min-w-0">
    <div class="card-body pb-3">
      <div class="d-flex flex-wrap align-items-center justify-content-between gap-3">
        <div>
          <h2 class="mb-0">Invitations</h2>
          <p v-if="subtitle" class="text-secondary mb-0 mt-1">{{ subtitle }}</p>
        </div>
        <div class="d-flex flex-wrap btn-list">
          <SearchInput v-model="searchQuery" @search="onSearch" />
          <DownloadDropdown
            :formats="['csv', 'json']"
            :disabled="items.length === 0"
            @download="onDownload"
          />
          <button
            v-if="assignableRoles.length > 0"
            type="button"
            class="btn btn-primary"
            @click="openCreateDialog"
          >
            <i class="ti ti-mail-plus icon" aria-hidden="true"></i>
            Invite User
          </button>
        </div>
      </div>

      <AlertBanner
        v-if="notice"
        class="mt-3 mb-0"
        variant="success"
        :message="notice"
        dismissible
        dismiss-label="Dismiss notification"
        @dismiss="notice = null"
      />

      <AlertBanner
        v-if="error"
        class="mt-3 mb-0"
        variant="danger"
        :message="error"
        dismissible
        dismiss-label="Dismiss error"
        @dismiss="error = null"
      />

      <span class="visually-hidden" role="status" aria-live="polite">
        {{ copyAnnouncement }}
      </span>
    </div>

    <ul
      ref="tablistRef"
      class="nav nav-tabs invitations-tablist px-3"
      role="tablist"
      focusgroup="tablist nomemory"
      aria-label="Filter invitations by status"
      @keydown="onTabKeydown"
    >
      <li
        v-for="filter in INVITATION_STATUS_FILTERS"
        :key="filter.value"
        class="nav-item"
        role="presentation"
      >
        <button
          :id="tabIds[filter.value]"
          :ref="(el) => setTabButtonRef(filter.value, el)"
          type="button"
          class="nav-link invitations-tab"
          :class="{ active: statusFilter === filter.value }"
          role="tab"
          :aria-selected="statusFilter === filter.value ? 'true' : 'false'"
          :aria-controls="panelId"
          :focusgroupstart="statusFilter === filter.value ? '' : undefined"
          :tabindex="statusFilter === filter.value ? 0 : -1"
          @click="onStatusFilterChange(filter.value)"
        >
          <i :class="[filter.icon, 'icon me-2']" aria-hidden="true"></i>
          <span>{{ filter.label }}</span>
        </button>
      </li>
    </ul>

    <div
      :id="panelId"
      role="tabpanel"
      :aria-labelledby="tabIds[statusFilter]"
      class="d-flex flex-column flex-fill min-w-0"
    >
      <div
        class="table-responsive workspace-invitations-table"
        tabindex="0"
        role="region"
        :aria-labelledby="tableCaptionId"
      >
        <table
          class="table card-table table-vcenter text-nowrap datatable mb-0 invitations-table-fixed"
        >
          <caption :id="tableCaptionId" class="visually-hidden">
            Workspace invitations
          </caption>
          <colgroup>
            <col />
            <col class="invitations-col-role" />
            <col class="invitations-col-status" />
            <col class="invitations-col-dates" />
            <col class="invitations-col-actions" />
          </colgroup>
          <thead>
            <tr>
              <TableSortableHeader
                field="email"
                label="Email"
                :sort="sort"
                :order="order"
                @sort="onSort"
              />
              <TableSortableHeader
                field="role"
                label="Role"
                :sort="sort"
                :order="order"
                @sort="onSort"
              />
              <th scope="col">Status</th>
              <TableSortableHeader
                field="expired_at"
                label="Expires At"
                :sort="sort"
                :order="order"
                @sort="onSort"
              />
              <th scope="col" class="text-end">
                <span class="visually-hidden">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody class="table-body">
            <tr v-if="loading || normalizedItems.length === 0">
              <td colspan="5" class="text-center py-5 text-secondary">
                <template v-if="loading">
                  <div class="spinner-border spinner-border-sm text-primary me-2" role="status">
                    <span class="visually-hidden">Loading invitations...</span>
                  </div>
                  Loading invitations...
                </template>
                <template v-else-if="searchQuery">
                  <div class="mb-2">No invitations match "{{ searchQuery }}".</div>
                  <button
                    type="button"
                    class="btn btn-sm btn-outline-secondary"
                    @click="clearSearch"
                  >
                    Clear search
                  </button>
                </template>
                <template v-else-if="statusFilter !== 'any'">
                  <div class="mb-2">No {{ activeStatusLabel }} invitations found.</div>
                  <button
                    type="button"
                    class="btn btn-sm btn-outline-secondary"
                    @click="clearFilters"
                  >
                    Show all invitations
                  </button>
                </template>
                <template v-else>
                  <div class="mb-2">No invitations sent yet.</div>
                  <button
                    v-if="assignableRoles.length > 0"
                    type="button"
                    class="btn btn-sm btn-primary"
                    @click="openCreateDialog"
                  >
                    <i class="ti ti-mail-plus icon me-1" aria-hidden="true"></i>
                    Invite User
                  </button>
                </template>
              </td>
            </tr>

            <tr v-for="invitation in loading ? [] : normalizedItems" :key="invitation.id">
              <th scope="row" class="fw-normal min-w-0">
                <div class="fw-medium text-truncate" :title="invitation.email || undefined">
                  {{ invitation.email || '—' }}
                </div>
                <div v-if="invitation.userId" class="small text-truncate">
                  <RouterLink
                    :to="{ name: 'user_profile', params: { user: invitation.userId } }"
                    class="text-secondary"
                  >
                    View user profile
                  </RouterLink>
                </div>
                <div v-else-if="invitation.openedAt" class="small text-secondary text-truncate">
                  Opened {{ formatDate(invitation.openedAt) }}
                </div>
              </th>
              <td>
                <span
                  class="badge"
                  :class="getUserRole(invitation.role ?? USER_ROLE_DEFAULT).badgeClass"
                >
                  {{ getUserRole(invitation.role ?? USER_ROLE_DEFAULT).label }}
                </span>
              </td>
              <td>
                <span class="badge" :class="getInvitationStatus(invitation).badgeClass">
                  {{ getInvitationStatus(invitation).label }}
                </span>
              </td>
              <td>
                <div class="text-secondary">{{ formatDate(invitation.expiredAt) }}</div>
                <div v-if="invitation.createdAt" class="small text-secondary">
                  Sent {{ formatDate(invitation.createdAt) }}
                </div>
              </td>
              <td class="text-end">
                <div class="btn-list flex-nowrap justify-content-end">
                  <button
                    v-if="isInvitationPending(invitation) && invitation.id"
                    type="button"
                    class="btn btn-sm btn-icon"
                    :aria-label="
                      copiedInvitationId === invitation.id
                        ? `Invitation link copied for ${invitation.email}`
                        : `Copy invitation link for ${invitation.email}`
                    "
                    title="Copy invitation link"
                    @click="copyInvitationLink(invitation)"
                  >
                    <i
                      class="icon"
                      :class="
                        copiedInvitationId === invitation.id
                          ? 'ti ti-check text-success'
                          : 'ti ti-link'
                      "
                      aria-hidden="true"
                    ></i>
                  </button>
                  <button
                    v-if="canRevokeInvitation(invitation, actorRole)"
                    type="button"
                    class="btn btn-sm btn-icon btn-outline-danger"
                    :aria-label="`Revoke invitation for ${invitation.email}`"
                    title="Revoke invitation"
                    @click="requestRevoke(invitation)"
                  >
                    <i class="ti ti-ban icon" aria-hidden="true"></i>
                  </button>
                  <RouterLink
                    v-if="invitation.userId"
                    :to="{ name: 'user_profile', params: { user: invitation.userId } }"
                    class="btn btn-sm btn-icon"
                    :aria-label="`View user profile for ${invitation.email}`"
                    title="View user profile"
                  >
                    <i class="ti ti-user icon" aria-hidden="true"></i>
                  </RouterLink>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <CardFooter class="bg-transparent mt-auto">
        <div class="col-auto d-flex align-items-center">
          <LimitSelect v-model="metadata.limit" @change="onLimitChange" />
        </div>
        <div class="col-auto">
          <Pagination :page="metadata.page" :pages="metadata.pages || 1" @change="onPageChange" />
        </div>
      </CardFooter>
    </div>

    <CreateInvitationDialog
      v-model:open="createDialogOpen"
      :assignable-roles="assignableRoles"
      :actor-role="actorRole"
      :loading="creatingInvitation"
      :error="createInvitationError"
      @submit="onCreateInvitation"
      @clear-error="createInvitationError = null"
    />

    <ConfirmDialog
      v-model:open="revokeDialogOpen"
      title="Revoke invitation"
      confirm-label="Revoke"
      variant="danger"
      :loading="revoking"
      @confirm="onConfirmRevoke"
    >
      Are you sure you want to revoke the invitation for
      <strong>{{ pendingRevoke?.email }}</strong>? They will no longer be able to use this link to
      sign up.
    </ConfirmDialog>
  </div>
</template>

<style scoped>
.invitations-tablist {
  flex-wrap: nowrap;
  overflow-x: auto;
  overflow-y: hidden;
}

.invitations-tablist .nav-item {
  flex: none;
}

.invitations-tab {
  position: relative;
}

.invitations-tab[aria-selected='true']::after {
  content: '';
  position: absolute;
  inset: 0 0 auto;
  border-block-start: 2px solid var(--tblr-primary);
  border-start-start-radius: inherit;
  border-start-end-radius: inherit;
}

.workspace-invitations-table {
  overflow-y: hidden;
}

.invitations-table-fixed {
  table-layout: fixed;
  width: 100%;
  min-inline-size: 620px;
}

.invitations-col-role {
  width: 6.5rem;
}

.invitations-col-status {
  width: 6.5rem;
}

.invitations-col-dates {
  width: 11.5rem;
}

.invitations-col-actions {
  width: 6rem;
}
</style>
