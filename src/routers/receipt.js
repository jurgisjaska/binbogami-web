import DashboardLayout from '@/layouts/DashboardLayout.vue'

export default [
  {
    path: '/receipts',
    name: 'receipts',
    component: () => import('@/views/finance/receipt/ReceiptsView.vue'),
    meta: {
      layout: DashboardLayout,
      title: 'Receipts',
      navigation: 'receipts'
    }
  },
  {
    path: '/receipts/upload',
    alias: '/receipts/new',
    name: 'receipt_upload',
    component: () => import('@/views/finance/receipt/ReceiptUploadView.vue'),
    meta: {
      layout: DashboardLayout,
      title: 'Upload Receipt',
      navigation: 'receipts'
    }
  },
  {
    path: '/receipts/:receipt',
    name: 'receipt',
    component: () => import('@/views/finance/receipt/ReceiptView.vue'),
    meta: {
      layout: DashboardLayout,
      title: 'Receipt Details',
      navigation: 'receipts'
    }
  }
]
