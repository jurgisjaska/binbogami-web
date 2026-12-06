import WorkspaceLayout from '@/layouts/WorkspaceLayout.vue'

export default [
  {
    path: '/workspace',
    name: 'workspace',
    redirect: { name: 'workspace_users' }
  },
  {
    path: '/workspace/users',
    name: 'workspace_users',
    component: () => import('@/views/workspace/UsersView.vue'),
    meta: {
      layout: WorkspaceLayout,
      title: 'Users',
      navigation: 'workspace',
      workspaceNavigation: 'users'
    }
  }
]
