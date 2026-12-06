<script setup>
import { RouterLink, useRoute } from 'vue-router'

const route = useRoute()

const navItems = [
  {
    name: 'workspace_users',
    label: 'Users',
    icon: 'ti ti-users',
    isActive: (currentRoute) => currentRoute.meta.workspaceNavigation === 'users'
  }
]
</script>

<template>
  <div class="card">
    <div class="card-body">
      <h2 class="subheader">Administration</h2>
      <nav aria-label="Workspace administration">
        <div class="list-group list-group-transparent">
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
        </div>
      </nav>
    </div>
  </div>
</template>
