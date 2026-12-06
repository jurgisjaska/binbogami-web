import DashboardLayout from '@/layouts/DashboardLayout.vue'

export default [
  {
    path: '/entries',
    name: 'entries',
    component: () => import('@/views/finance/entry/EntriesView.vue'),
    meta: {
      layout: DashboardLayout,
      title: 'Entries',
      navigation: 'entries'
    }
  },
  {
    path: '/entries/new',
    name: 'entry_create',
    component: () => import('@/views/finance/entry/EntryView.vue'),
    meta: {
      layout: DashboardLayout,
      title: 'Create Entry',
      navigation: 'entries'
    }
  },
  {
    path: '/entries/:entry',
    name: 'entry',
    component: () => import('@/views/finance/entry/EntryView.vue'),
    meta: {
      layout: DashboardLayout,
      title: 'Edit Entry',
      navigation: 'entries'
    }
  }
]
