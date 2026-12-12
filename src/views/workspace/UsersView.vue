<script setup>
import AlertBanner from '@/components/AlertBanner.vue'
import CardFooter from '@/components/card/CardFooter.vue'
import DownloadDropdown from '@/components/card/header/DownloadDropdown.vue'
import SearchInput from '@/components/card/header/SearchInput.vue'
import TableEmptyState from '@/components/card/table/TableEmptyState.vue'
import TableSortableHeader from '@/components/card/table/TableSortableHeader.vue'
import ConfirmDialog from '@/components/ConfirmDialog.vue'
import LimitSelect from '@/components/pagination/LimitSelect.vue'
import Pagination from '@/components/pagination/Pagination.vue'
import UserAvatar from '@/components/user/UserAvatar.vue'
import UserProfileLink from '@/components/user/UserProfileLink.vue'
import CreateUserDialog from '@/components/workspace/CreateUserDialog.vue'
import { useResourceList } from '@/composables/useResourceList.js'
import { useUserStore } from '@/stores/user.js'
import { formatDate } from '@/utils/date.js'
import {
  canDeleteUser,
  formatUserName,
  getAssignableUserRoles,
  getUserRole,
  getUserStatus,
  normalizeUser
} from '@/utils/user.js'
import { computed, inject, ref, useId } from 'vue'

const EXPORT_COLUMNS = [
  { key: 'id', label: 'ID' },
  { key: 'name', label: 'Name' },
  { key: 'surname', label: 'Surname' },
  { key: 'email', label: 'Email' },
  { key: 'position', label: 'Position' },
  { key: 'role', label: 'Role', format: (value) => getUserRole(value).label },
  { key: 'status', label: 'Status', format: (_value, row) => getUserStatus(row).label },
  { key: 'createdAt', label: 'Created At' }
]

const userApi = inject('userApi')
const userStore = useUserStore()
const tableCaptionId = useId()

const currentUser = computed(() => normalizeUser(userStore.get))
const actorRole = computed(() => Number(currentUser.value?.role || 0))
const assignableRoles = computed(() => getAssignableUserRoles(actorRole.value))

const createDialogOpen = ref(false)
const creatingUser = ref(false)
const createUserError = ref(null)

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
  deleteDialogOpen,
  pendingItem,
  deleting,
  load,
  onSearch,
  clearSearch,
  onDownload,
  onLimitChange,
  onPageChange,
  onSort,
  requestDeleteSingle,
  onConfirmDelete
} = useResourceList({
  endpoint: '/v1/users',
  singular: 'user',
  plural: 'users',
  apiKey: 'userApi',
  exportColumns: EXPORT_COLUMNS,
  exportFilename: 'users',
  getItemLabel: (item) => formatUserName(item)
})

const pendingDeleteLabel = computed(() => formatUserName(pendingItem.value))

const openCreateDialog = () => {
  createUserError.value = null
  createDialogOpen.value = true
}

const onCreateUser = async (payload) => {
  creatingUser.value = true
  createUserError.value = null
  error.value = null
  notice.value = null

  try {
    const response = await userApi.post('/v1/users', payload)
    const created = normalizeUser(response.data?.data ?? response.data)
    createDialogOpen.value = false

    const displayName = formatUserName(created) || payload.email
    const targetEmail = created?.email || payload.email
    notice.value = `User "${displayName}" created. A password setup link has been sent to ${targetEmail}.`

    metadata.value.page = 1
    await load()
  } catch (e) {
    createUserError.value = e.response?.data?.message || 'Failed to create user.'
  } finally {
    creatingUser.value = false
  }
}
</script>

<template>
  <div class="workspace-users-page d-flex flex-column flex-fill min-w-0">
    <div class="card-body pb-3">
      <div class="d-flex flex-wrap align-items-center justify-content-between gap-3">
        <div>
          <h2 class="mb-0">Users</h2>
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
            <i class="ti ti-user-plus icon" aria-hidden="true"></i>
            Add User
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
    </div>

    <div
      class="table-responsive border-top workspace-users-table"
      tabindex="0"
      role="region"
      :aria-labelledby="tableCaptionId"
    >
      <table class="table card-table table-vcenter text-nowrap datatable mb-0 users-table-fixed">
        <caption :id="tableCaptionId" class="visually-hidden">
          Workspace users
        </caption>
        <colgroup>
          <col />
          <col class="users-col-position" />
          <col class="users-col-role" />
          <col class="users-col-status" />
          <col class="users-col-created" />
          <col class="users-col-actions" />
        </colgroup>
        <thead>
          <tr>
            <TableSortableHeader
              field="name"
              label="Name"
              :sort="sort"
              :order="order"
              @sort="onSort"
            />
            <TableSortableHeader
              field="position"
              label="Position"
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
              field="created_at"
              label="Created At"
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
          <TableEmptyState
            v-if="loading || items.length === 0"
            :colspan="6"
            :loading="loading"
            :search-query="searchQuery"
            plural="users"
            create-label=""
            :create-to="{ name: 'workspace_users' }"
            empty-message="No users found."
            :show-create="false"
            @clear-search="clearSearch"
          />
          <tr v-for="user in loading ? [] : items" :key="user.id">
            <th scope="row" class="fw-normal min-w-0">
              <div class="d-flex py-1 align-items-center min-w-0">
                <UserAvatar :user="user" size="sm" class="me-2 flex-shrink-0" />
                <div class="flex-fill min-w-0">
                  <div class="fw-medium text-truncate">
                    <UserProfileLink :user="user" class="text-reset" />
                  </div>
                  <div class="text-secondary small text-truncate" :title="user.email || undefined">
                    {{ user.email || '—' }}
                  </div>
                </div>
              </div>
            </th>
            <td class="text-secondary text-truncate" :title="user.position || undefined">
              {{ user.position || '—' }}
            </td>
            <td>
              <span class="badge" :class="getUserRole(user.role).badgeClass">
                {{ getUserRole(user.role).label }}
              </span>
            </td>
            <td>
              <span class="badge" :class="getUserStatus(user).badgeClass">
                {{ getUserStatus(user).label }}
              </span>
            </td>
            <td class="text-secondary">{{ formatDate(user.createdAt) }}</td>
            <td class="text-end">
              <button
                v-if="canDeleteUser(currentUser, user)"
                type="button"
                class="btn btn-sm btn-icon btn-outline-danger"
                :aria-label="`Delete ${formatUserName(user)}`"
                title="Delete user"
                @click="requestDeleteSingle(user)"
              >
                <i class="ti ti-trash icon" aria-hidden="true"></i>
              </button>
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

    <CreateUserDialog
      v-model:open="createDialogOpen"
      :assignable-roles="assignableRoles"
      :actor-role="actorRole"
      :loading="creatingUser"
      :error="createUserError"
      @submit="onCreateUser"
      @clear-error="createUserError = null"
    />

    <ConfirmDialog
      v-model:open="deleteDialogOpen"
      title="Delete user"
      confirm-label="Delete"
      variant="danger"
      :loading="deleting"
      @confirm="onConfirmDelete"
    >
      Are you sure you want to delete
      <strong>{{ pendingDeleteLabel }}</strong>
      <template v-if="pendingItem?.email"> ({{ pendingItem.email }})</template>? They will
      immediately lose access to the workspace.
    </ConfirmDialog>
  </div>
</template>

<style scoped>
.workspace-users-table {
  overflow-y: hidden;
}

.users-table-fixed {
  table-layout: fixed;
  width: 100%;
  min-inline-size: 640px;
}

.users-col-position {
  width: 8.5rem;
}

.users-col-role {
  width: 6.5rem;
}

.users-col-status {
  width: 5.5rem;
}

.users-col-created {
  width: 10rem;
}

.users-col-actions {
  width: 3.75rem;
}
</style>
