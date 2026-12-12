<!-- eslint-disable vue/multi-word-components-names -->
<script setup>
import UserAvatar from '@/components/user/UserAvatar.vue'
import { useTokenStore } from '@/stores/token.js'
import { useUserStore } from '@/stores/user.js'
import { getUserRole, isUserAdmin } from '@/utils/user.js'
import { computed } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'

const userStore = useUserStore()
const tokenStore = useTokenStore()
const route = useRoute()
const router = useRouter()
const user = computed(() => userStore.get)
const isAdmin = computed(() => isUserAdmin(user.value))

const navItems = [
  {
    name: 'dashboard',
    label: 'Dashboard',
    icon: 'ti ti-layout-dashboard',
    isActive: (currentRoute) => currentRoute.name === 'dashboard'
  },
  {
    name: 'books',
    label: 'Books',
    icon: 'ti ti-book',
    isActive: (currentRoute) => currentRoute.meta.navigation === 'books'
  },
  {
    name: 'locations',
    label: 'Locations',
    icon: 'ti ti-map-pin',
    isActive: (currentRoute) => currentRoute.meta.navigation === 'locations'
  },
  {
    name: 'categories',
    label: 'Categories',
    icon: 'ti ti-tags',
    isActive: (currentRoute) => currentRoute.meta.navigation === 'categories'
  },
  {
    name: 'entries',
    label: 'Entries',
    icon: 'ti ti-receipt',
    isActive: (currentRoute) => currentRoute.meta.navigation === 'entries'
  },
  {
    name: 'receipts',
    label: 'Receipts',
    icon: 'ti ti-file-invoice',
    isActive: (currentRoute) => currentRoute.meta.navigation === 'receipts'
  }
]

const signout = () => {
  tokenStore.clear()
  userStore.clear()

  router.push({ name: 'home' })
}

;(() => {
  if (!user.value) {
    router.push({ name: 'signin' })
  }
})()
</script>

<template>
  <header class="navbar navbar-expand-md d-print-none">
    <div class="container">
      <div class="navbar-brand navbar-brand-autodark d-none-navbar-horizontal pe-0 pe-md-3">
        <RouterLink :to="{ name: 'dashboard' }"
          ><img src="@/assets/binbogami.png" alt="Binbogami"
        /></RouterLink>
      </div>

      <ul
        class="navbar-nav col-12 col-lg-auto me-lg-auto mb-2 justify-content-center mb-md-0"
        v-if="user"
      >
        <li
          v-for="item in navItems"
          :key="item.name"
          class="nav-item"
          :class="{ active: item.isActive(route) }"
        >
          <RouterLink
            class="nav-link"
            :to="{ name: item.name }"
            :aria-current="item.isActive(route) ? 'page' : undefined"
          >
            <span class="nav-link-icon" aria-hidden="true">
              <i class="icon" :class="item.icon"></i>
            </span>
            <span class="nav-link-title">{{ item.label }}</span>
          </RouterLink>
        </li>
      </ul>

      <div class="navbar-nav flex-row order-md-last">
        <div class="d-none d-md-flex">
          <div class="nav-item">
            <a
              href="?theme=dark"
              class="nav-link px-0 hide-theme-dark"
              data-bs-toggle="tooltip"
              data-bs-placement="bottom"
              aria-label="Enable dark mode"
              data-bs-original-title="Enable dark mode"
            >
              <i class="ti ti-moon icon" aria-hidden="true"></i>
            </a>
            <a
              href="?theme=light"
              class="nav-link px-0 hide-theme-light"
              data-bs-toggle="tooltip"
              data-bs-placement="bottom"
              aria-label="Enable light mode"
              data-bs-original-title="Enable light mode"
            >
              <i class="ti ti-sun icon" aria-hidden="true"></i>
            </a>
          </div>
          <div class="nav-item dropdown d-none d-md-flex">
            <a
              href="#"
              class="nav-link px-0"
              data-bs-toggle="dropdown"
              tabindex="-1"
              aria-label="Show notifications"
              data-bs-auto-close="outside"
              @click.prevent
            >
              <i class="ti ti-bell icon" aria-hidden="true"></i>
              <span class="badge bg-red"></span>
            </a>
            <div class="dropdown-menu dropdown-menu-arrow dropdown-menu-end dropdown-menu-card">
              <div class="card">
                <div class="card-header d-flex">
                  <h3 class="card-title">Notifications</h3>
                  <div class="btn-close ms-auto" data-bs-dismiss="dropdown"></div>
                </div>
              </div>
            </div>
          </div>
          <div class="nav-item dropdown" v-if="user">
            <a
              href="#"
              class="nav-link d-flex lh-1 p-0 px-2"
              data-bs-toggle="dropdown"
              aria-label="Open user menu"
              aria-expanded="false"
              @click.prevent
            >
              <UserAvatar :user="user" size="sm" />
              <div class="d-none d-xl-block ps-2">
                <div>{{ user?.name }} {{ user?.surname }}</div>
                <div class="mt-1 small text-secondary">
                  {{ user?.position || getUserRole(user?.role).label }}
                </div>
              </div>
            </a>
            <div class="dropdown-menu dropdown-menu-end dropdown-menu-arrow">
              <RouterLink
                class="dropdown-item"
                :class="{ active: route.meta.navigation === 'profile' }"
                :aria-current="route.meta.navigation === 'profile' ? 'page' : undefined"
                :to="{ name: 'users_profile' }"
              >
                <i class="ti ti-user icon dropdown-item-icon" aria-hidden="true"></i>
                Profile
              </RouterLink>
              <RouterLink
                class="dropdown-item"
                :class="{ active: route.meta.navigation === 'settings' }"
                :aria-current="route.meta.navigation === 'settings' ? 'page' : undefined"
                :to="{ name: 'users_settings' }"
              >
                <i class="ti ti-settings icon dropdown-item-icon" aria-hidden="true"></i>
                Settings
              </RouterLink>
              <template v-if="isAdmin">
                <div class="dropdown-divider"></div>
                <RouterLink
                  class="dropdown-item"
                  :class="{ active: route.meta.navigation === 'workspace' }"
                  :aria-current="route.meta.navigation === 'workspace' ? 'page' : undefined"
                  :to="{ name: 'workspace' }"
                >
                  <i class="ti ti-building-cog icon dropdown-item-icon" aria-hidden="true"></i>
                  Workspace
                </RouterLink>
              </template>
              <div class="dropdown-divider"></div>
              <a class="dropdown-item text-danger" @click.prevent="signout">
                <i
                  class="ti ti-logout icon dropdown-item-icon text-danger"
                  aria-hidden="true"
                ></i>
                Sign Out
              </a>
            </div>
          </div>
        </div>
      </div>

      <!--      <div class="text-end" v-if="!user">-->
      <!--        <RouterLink class="btn btn-primary me-2" :to="{name: 'signin'}" v-if="!user">-->
      <!--          Sign In-->
      <!--        </RouterLink>-->
      <!--        <RouterLink class="btn btn-secondary" :to="{name: 'signup', params: {invitation: ''}}" v-if="!user">-->
      <!--          Sign Up-->
      <!--        </RouterLink>-->
      <!--      </div>-->
    </div>
  </header>
</template>

<style scoped>
.navbar-brand img {
  max-height: 32px;
}

.nav-link-icon .icon {
  display: block;
  line-height: 1;
}

.nav-item.active .nav-link {
  --tblr-nav-link-icon-color: currentColor;
  --tblr-nav-link-hover-icon-color: currentColor;
}
</style>
