import ProfileLayout from '@/layouts/ProfileLayout.vue'

export default [
  {
    path: '/users',
    name: 'users_profile',
    component: () => import('@/views/user/ProfileView.vue'),
    meta: {
      layout: ProfileLayout,
      title: 'Profile',
      navigation: 'profile'
    }
  },
  {
    path: '/users/settings',
    name: 'users_settings',
    component: () => import('@/views/user/SettingsView.vue'),
    meta: {
      layout: ProfileLayout,
      title: 'Account Settings',
      navigation: 'settings'
    }
  },
  {
    path: '/users/:user',
    name: 'user_profile',
    component: () => import('@/views/user/ProfileView.vue'),
    meta: {
      layout: ProfileLayout,
      title: 'Profile',
      navigation: 'profile'
    }
  }
]
