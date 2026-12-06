import DashboardLayout from '@/layouts/DashboardLayout.vue'

export default [
  {
    path: '/books',
    name: 'books',
    component: () => import('@/views/finance/book/BooksView.vue'),
    meta: {
      layout: DashboardLayout,
      title: 'Books',
      navigation: 'books'
    }
  },
  {
    path: '/books/new',
    name: 'book_create',
    component: () => import('@/views/finance/book/BookView.vue'),
    meta: {
      layout: DashboardLayout,
      title: 'Create Book',
      navigation: 'books'
    }
  },
  {
    path: '/books/:book',
    name: 'book',
    component: () => import('@/views/finance/book/BookView.vue'),
    meta: {
      layout: DashboardLayout,
      title: 'Edit Book',
      navigation: 'books'
    }
  }
]
