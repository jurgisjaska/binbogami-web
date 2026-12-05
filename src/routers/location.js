import DashboardLayout from '@/layouts/DashboardLayout.vue'

export default [
  {
    path: '/locations',
    name: 'locations',
    component: () => import('@/views/finance/location/LocationsView.vue'),
    meta: {
      layout: DashboardLayout,
      title: 'Locations',
      navigation: 'locations'
    }
  },
  {
    path: '/locations/new',
    name: 'location_create',
    component: () => import('@/views/finance/location/LocationView.vue'),
    meta: {
      layout: DashboardLayout,
      title: 'Create Location',
      navigation: 'locations'
    }
  },
  {
    path: '/locations/:location',
    name: 'location',
    component: () => import('@/views/finance/location/LocationView.vue'),
    meta: {
      layout: DashboardLayout,
      title: 'Edit Location',
      navigation: 'locations'
    }
  }
]
