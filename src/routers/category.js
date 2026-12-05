import DashboardLayout from '@/layouts/DashboardLayout.vue'

export default [
  {
    path: '/categories',
    name: 'categories',
    component: () => import('@/views/finance/category/CategoriesView.vue'),
    meta: {
      layout: DashboardLayout,
      title: 'Categories',
      navigation: 'categories'
    }
  },
  {
    path: '/categories/new',
    name: 'category_create',
    component: () => import('@/views/finance/category/CategoryView.vue'),
    meta: {
      layout: DashboardLayout,
      title: 'Create Category',
      navigation: 'categories'
    }
  },
  {
    path: '/categories/:category',
    name: 'category',
    component: () => import('@/views/finance/category/CategoryView.vue'),
    meta: {
      layout: DashboardLayout,
      title: 'Edit Category',
      navigation: 'categories'
    }
  }
]
