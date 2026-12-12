<script setup>
import { RouterLink, useRoute } from 'vue-router'

const route = useRoute()

const navItems = [
  {
    name: 'workspace_users',
    label: 'Users',
    icon: 'ti ti-users',
    isActive: (currentRoute) => currentRoute.meta.workspaceNavigation === 'users'
  },
  {
    name: 'workspace_invitations',
    label: 'Invitations',
    icon: 'ti ti-mail-plus',
    isActive: (currentRoute) => currentRoute.meta.workspaceNavigation === 'invitations'
  }
]
</script>

<template>
  <div class="card-body">
    <h2 class="subheader">Workspace</h2>
    <nav aria-label="Workspace settings" class="list-group list-group-transparent">
      <RouterLink
        v-for="item in navItems"
        :key="item.name"
        :to="{ name: item.name }"
        class="list-group-item list-group-item-action d-flex align-items-center"
        :class="{ active: item.isActive(route) }"
        :aria-current="item.isActive(route) ? 'page' : undefined"
      >
        <i class="icon me-2" :class="item.icon" aria-hidden="true"></i>
        <span>{{ item.label }}</span>
      </RouterLink>
    </nav>

    <h2 class="subheader mt-4">Shortcuts</h2>
    <nav aria-label="Profile shortcuts" class="list-group list-group-transparent">
      <RouterLink
        :to="{ name: 'users_profile' }"
        class="list-group-item list-group-item-action d-flex align-items-center"
      >
        <i class="ti ti-id icon me-2" aria-hidden="true"></i>
        My Profile
      </RouterLink>
      <RouterLink
        :to="{ name: 'users_settings' }"
        class="list-group-item list-group-item-action d-flex align-items-center"
      >
        <i class="ti ti-settings icon me-2" aria-hidden="true"></i>
        Account Settings
      </RouterLink>
    </nav>
  </div>
</template>
