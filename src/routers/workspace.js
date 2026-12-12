import WorkspaceLayout from '@/layouts/WorkspaceLayout.vue'

export default [
  {
    path: '/workspace',
    name: 'workspace',
    redirect: { name: 'workspace_users' },
    meta: {
      requiresAdmin: true
    }
  },
  {
    path: '/workspace/users',
    name: 'workspace_users',
    component: () => import('@/views/workspace/UsersView.vue'),
    meta: {
      layout: WorkspaceLayout,
      title: 'Workspace Settings',
      navigation: 'workspace',
      workspaceNavigation: 'users',
      requiresAdmin: true
    }
  }
]
