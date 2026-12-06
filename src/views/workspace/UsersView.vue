<script setup>
import AlertBanner from '@/components/AlertBanner.vue'
import CardFooter from '@/components/card/CardFooter.vue'
import CardHeader from '@/components/card/CardHeader.vue'
import DownloadDropdown from '@/components/card/header/DownloadDropdown.vue'
import SearchInput from '@/components/card/header/SearchInput.vue'
import TableEmptyState from '@/components/card/table/TableEmptyState.vue'
import TableSortableHeader from '@/components/card/table/TableSortableHeader.vue'
import LimitSelect from '@/components/pagination/LimitSelect.vue'
import Pagination from '@/components/pagination/Pagination.vue'
import UserProfileLink from '@/components/user/UserProfileLink.vue'
import { useResourceList } from '@/composables/useResourceList.js'
import { formatDate } from '@/utils/date.js'
import { getUserInitials, getUserRole, getUserStatus } from '@/utils/user.js'
import { useId } from 'vue'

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

const tableCaptionId = useId()

const {
  items,
  metadata,
  searchQuery,
  sort,
  order,
  loading,
  error,
  subtitle,
  onSearch,
  clearSearch,
  onDownload,
  onLimitChange,
  onPageChange,
  onSort
} = useResourceList({
  endpoint: '/v1/users',
  singular: 'user',
  plural: 'users',
  apiKey: 'userApi',
  exportColumns: EXPORT_COLUMNS,
  exportFilename: 'users'
})
</script>

<template>
  <div class="workspace-users-page">
    <AlertBanner
      v-if="error"
      variant="danger"
      :message="error"
      dismissible
      dismiss-label="Dismiss error"
      @dismiss="error = null"
    />

    <div class="card workspace-users">
      <CardHeader title="Users" :subtitle="subtitle">
        <SearchInput v-model="searchQuery" @search="onSearch" />
        <DownloadDropdown
          :formats="['csv', 'json']"
          :disabled="items.length === 0"
          @download="onDownload"
        />
      </CardHeader>

      <div
        class="table-responsive"
        tabindex="0"
        role="region"
        :aria-labelledby="tableCaptionId"
      >
        <table class="table card-table table-vcenter text-nowrap datatable">
          <caption :id="tableCaptionId" class="visually-hidden">
            Workspace users
          </caption>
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
                field="email"
                label="Email"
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
              <th scope="row" class="fw-normal">
                <div class="d-flex align-items-center">
                  <span class="avatar avatar-xs me-2" aria-hidden="true">
                    {{ getUserInitials(user) }}
                  </span>
                  <UserProfileLink :user="user" class="text-reset fw-medium" />
                </div>
              </th>
              <td class="text-secondary">{{ user.email || '—' }}</td>
              <td class="text-secondary">{{ user.position || '—' }}</td>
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
            </tr>
          </tbody>
        </table>
      </div>

      <CardFooter>
        <div class="col-auto d-flex align-items-center">
          <LimitSelect v-model="metadata.limit" @change="onLimitChange" />
        </div>
        <div class="col-auto">
          <Pagination :page="metadata.page" :pages="metadata.pages || 1" @change="onPageChange" />
        </div>
      </CardFooter>
    </div>
  </div>
</template>
