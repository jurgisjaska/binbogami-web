import DashboardLayout from '@/layouts/DashboardLayout.vue'
import DefaultLayout from '@/layouts/DefaultLayout.vue'
import { useUserStore } from '@/stores/user.js'
import { isUserAdmin } from '@/utils/user.js'
import HomeView from '@/views/HomeView.vue'
import { createRouter, createWebHistory } from 'vue-router'

// separated routes
import authRoutes from './auth.js'
import bookRoutes from './book.js'
import categoryRoutes from './category.js'
import entryRoutes from './entry.js'
import errorRoutes from './error.js'
import locationRoutes from './location.js'
import receiptRoutes from './receipt.js'
import userRoutes from './user.js'
import workspaceRoutes from './workspace.js'

// @todo add before checks for the token

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      name: 'home',
      component: HomeView,
      meta: {
        layout: DefaultLayout,
        title: 'Home'
      }
    },

    {
      path: '/about',
      name: 'about',
      component: () => import('@/views/AboutView.vue'),
      meta: {
        layout: DefaultLayout,
        title: 'About'
      }
    },
    {
      path: '/dashboard',
      name: 'dashboard',
      component: () => import('@/views/DashboardView.vue'),
      meta: {
        layout: DashboardLayout,
        title: 'Dashboard'
      }
    },
    ...authRoutes,
    ...userRoutes,
    ...workspaceRoutes,
    ...bookRoutes,
    ...categoryRoutes,
    ...entryRoutes,
    ...locationRoutes,
    ...receiptRoutes,
    ...errorRoutes
  ]
})

router.beforeEach((to) => {
  if (to.matched.some((record) => record.meta?.requiresAdmin)) {
    const userStore = useUserStore()
    if (!userStore.get) {
      return { name: 'signin' }
    }
    if (!isUserAdmin(userStore.get)) {
      return { name: 'dashboard' }
    }
  }
})

export default router
