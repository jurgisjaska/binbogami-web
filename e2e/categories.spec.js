import { test, expect } from '@playwright/test'
import { FIXTURE_USERS } from './fixtures/users.js'

const MOCK_JWT =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIwNWU3MjU3YS1iMjFjLTExZWUtOWE3YS01YWI3NWYwYzFjYWIiLCJleHAiOjQ3MzM1MTA0MDB9.signature'

const INITIAL_CATEGORIES = [
  {
    id: 'cat-1',
    name: 'Groceries',
    description: 'Supermarket and fresh produce',
    color: '#2fb344',
    icon: 'fa-solid fa-cart-shopping',
    created_by: FIXTURE_USERS.JACK_ONEIL,
    created_at: '2026-01-15T10:30:00Z',
    updated_at: '2026-01-20T14:00:00Z'
  },
  {
    id: 'cat-2',
    name: 'Utilities',
    description: 'Electricity, water, and internet bills',
    color: '#f59f00',
    icon: 'fa-solid fa-bolt',
    created_by: FIXTURE_USERS.SAMANTHA_CARTER,
    created_at: '2026-01-16T08:15:00Z',
    updated_at: '2026-01-16T08:15:00Z'
  },
  {
    id: 'cat-3',
    name: 'Dining',
    description: 'Restaurants and coffee shops',
    color: '#d63939',
    icon: 'fa-solid fa-utensils',
    created_by: FIXTURE_USERS.TEALC,
    created_at: '2026-01-17T19:45:00Z',
    updated_at: '2026-01-17T19:45:00Z'
  }
]

const setupUsersApi = async (page) => {
  const usersById = Object.fromEntries(
    Object.values(FIXTURE_USERS).map((fixtureUser) => [fixtureUser.id, fixtureUser])
  )

  await page.route('**/v1/users/*', async (route) => {
    const url = new URL(route.request().url())
    const id = url.pathname.split('/').pop()
    const matched = usersById[id]

    if (!matched) {
      await route.fulfill({
        status: 404,
        contentType: 'application/json',
        body: JSON.stringify({ message: 'user not found' })
      })
      return
    }

    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ data: matched })
    })
  })
}

const authenticatePage = async (page) => {
  await page.addInitScript(
    ({ token, user }) => {
      localStorage.setItem('binbogami_token', token)
      localStorage.setItem('binbogami_user', JSON.stringify(user))
    },
    { token: MOCK_JWT, user: FIXTURE_USERS.JACK_ONEIL }
  )
}

const setupCategoriesApi = async (page, initialItems = INITIAL_CATEGORIES) => {
  let store = initialItems.map((item) => ({ ...item }))
  const requests = []

  await page.route('**/v1/categories**', async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    const method = request.method()
    const pathname = url.pathname

    requests.push({
      method,
      pathname,
      searchParams: Object.fromEntries(url.searchParams.entries()),
      body: request.postData() ? JSON.parse(request.postData()) : null
    })

    // Collection routes: /v1/categories
    if (/\/v1\/categories\/?$/.test(pathname)) {
      if (method === 'GET') {
        const search = (url.searchParams.get('search') || '').trim().toLowerCase()
        const sort = url.searchParams.get('sort')
        const order = url.searchParams.get('order') || 'asc'
        const pageNum = Number(url.searchParams.get('page') || 1)
        const limit = Number(url.searchParams.get('limit') || 25)

        let filtered = store.filter((cat) => {
          if (!search) return true
          return (
            cat.name.toLowerCase().includes(search) ||
            (cat.description || '').toLowerCase().includes(search)
          )
        })

        if (sort) {
          filtered = [...filtered].sort((a, b) => {
            const aVal = String(a[sort] || '').toLowerCase()
            const bVal = String(b[sort] || '').toLowerCase()
            return order === 'desc' ? bVal.localeCompare(aVal) : aVal.localeCompare(bVal)
          })
        }

        const total = filtered.length
        const pages = Math.max(1, Math.ceil(total / limit))
        const start = (pageNum - 1) * limit
        const paginated = filtered.slice(start, start + limit)

        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            data: paginated,
            metadata: {
              page: pageNum,
              pages,
              limit,
              total
            }
          })
        })
        return
      }

      if (method === 'POST') {
        const payload = JSON.parse(request.postData())
        const created = {
          id: `cat-${Date.now()}`,
          name: payload.name,
          description: payload.description || '',
          color: payload.color || '#206bc4',
          icon: payload.icon || 'fa-solid fa-tag',
          created_by: FIXTURE_USERS.JACK_ONEIL,
          created_at: '2026-02-01T12:00:00Z',
          updated_at: '2026-02-01T12:00:00Z'
        }
        store.unshift(created)
        await route.fulfill({
          status: 201,
          contentType: 'application/json',
          body: JSON.stringify({ data: created })
        })
        return
      }
    }

    // Item routes: /v1/categories/:id
    const idMatch = pathname.match(/\/v1\/categories\/([^/]+)$/)
    if (idMatch) {
      const id = idMatch[1]
      const index = store.findIndex((item) => item.id === id)

      if (method === 'GET') {
        if (index === -1) {
          await route.fulfill({
            status: 404,
            contentType: 'application/json',
            body: JSON.stringify({ message: 'Category not found' })
          })
          return
        }
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ data: store[index] })
        })
        return
      }

      if (method === 'PUT') {
        if (index === -1) {
          await route.fulfill({
            status: 404,
            contentType: 'application/json',
            body: JSON.stringify({ message: 'Category not found' })
          })
          return
        }
        const payload = JSON.parse(request.postData())
        store[index] = {
          ...store[index],
          name: payload.name,
          description: payload.description ?? '',
          color: payload.color || store[index].color,
          icon: payload.icon || store[index].icon,
          updated_at: '2026-02-02T15:00:00Z'
        }
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ data: store[index] })
        })
        return
      }

      if (method === 'DELETE') {
        if (index === -1) {
          await route.fulfill({
            status: 404,
            contentType: 'application/json',
            body: JSON.stringify({ message: 'Category not found' })
          })
          return
        }
        store.splice(index, 1)
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ message: 'Deleted' })
        })
        return
      }
    }

    await route.continue()
  })

  return {
    getStore: () => store,
    getRequests: () => requests
  }
}

test.describe('Categories List & CRUD Flows', () => {
  test.beforeEach(async ({ page }) => {
    await authenticatePage(page)
  })

  test('should list categories, search, sort, and handle empty search state', async ({ page }) => {
    await setupCategoriesApi(page)
    await page.goto('/categories')

    await expect(page.getByRole('heading', { name: 'Categories', level: 3 })).toBeVisible()
    await expect(page.getByText('3 categories')).toBeVisible()
    await expect(page.locator('tbody a.fw-medium', { hasText: 'Groceries' })).toBeVisible()
    await expect(page.locator('tbody a.fw-medium', { hasText: 'Utilities' })).toBeVisible()
    await expect(page.locator('tbody a.fw-medium', { hasText: 'Dining' })).toBeVisible()
    await expect(page.getByRole('link', { name: "Jack O'Neil" })).toHaveAttribute(
      'href',
      `/users/${FIXTURE_USERS.JACK_ONEIL.id}`
    )
    await expect(page.getByRole('link', { name: 'Samantha Carter' })).toHaveAttribute(
      'href',
      `/users/${FIXTURE_USERS.SAMANTHA_CARTER.id}`
    )
    await expect(page.getByRole('link', { name: "Teal'c Chulak" })).toHaveAttribute(
      'href',
      `/users/${FIXTURE_USERS.TEALC.id}`
    )

    // Sort by Name ascending, then descending
    const nameSortBtn = page.getByRole('button', { name: 'Name' })
    await nameSortBtn.click()
    await expect(page.locator('tbody tr').first()).toContainText('Dining')

    await nameSortBtn.click()
    await expect(page.locator('tbody tr').first()).toContainText('Utilities')

    // Search for a specific category
    const searchInput = page.getByPlaceholder('Search...')
    await searchInput.fill('Groceries')
    await expect(page.locator('tbody tr')).toHaveCount(1)
    await expect(page.locator('tbody a.fw-medium', { hasText: 'Groceries' })).toBeVisible()

    // Search with no results and clear search
    await searchInput.fill('nonexistent-xyz')
    await expect(page.getByText('No categories match "nonexistent-xyz".')).toBeVisible()
    await page.getByRole('button', { name: 'Clear search' }).click()
    await expect(page.locator('tbody tr')).toHaveCount(3)
  })

  test('should validate form and create a new category with color and icon pickers', async ({
    page
  }) => {
    const apiMock = await setupCategoriesApi(page)
    await page.goto('/categories')

    await page.getByRole('link', { name: 'Create Category' }).click()
    await expect(page).toHaveURL(/\/categories\/new$/)
    await expect(page.getByRole('heading', { name: 'Create Category', level: 3 })).toBeVisible()

    const nameInput = page.locator('input[name="name"]')
    const descInput = page.locator('textarea[name="description"]')

    // Submit empty form to trigger validation
    await page.getByRole('button', { name: 'Create Category' }).click()
    await expect(page.getByText('Category name is required.')).toBeVisible()
    await expect(nameInput).toHaveAttribute('aria-invalid', 'true')

    // Fill name and description
    await nameInput.fill('Travel')
    await expect(page.getByText('Category name is required.')).not.toBeVisible()
    await descInput.fill('Flights, hotels, and trips')

    // Select a color preset and filter/select an icon preset
    await page.getByRole('button', { name: 'Select color Teal' }).click()
    await page.getByPlaceholder('Filter icons (e.g. food, car, bill)...').fill('flight')
    await page.getByRole('button', { name: 'Travel' }).click()

    // Live preview updates
    await expect(page.locator('.category-preview')).toContainText('Travel')
    await expect(page.locator('.category-preview')).toContainText('Flights, hotels, and trips')

    // Submit valid form
    await page.getByRole('button', { name: 'Create Category' }).click()
    await expect(page).toHaveURL(/\/categories$/)
    await expect(page.getByText('Category "Travel" created successfully.')).toBeVisible()
    await expect(page.locator('tbody a.fw-medium', { hasText: 'Travel' })).toBeVisible()

    const postReq = apiMock.getRequests().find((r) => r.method === 'POST')
    expect(postReq.body).toEqual({
      name: 'Travel',
      description: 'Flights, hotels, and trips',
      color: '#0ca678',
      icon: 'fa-solid fa-plane'
    })
  })

  test('should edit an existing category and save changes', async ({ page }) => {
    const apiMock = await setupCategoriesApi(page)
    await page.goto('/categories')

    await page.getByRole('link', { name: 'Edit Groceries' }).click()
    await expect(page).toHaveURL(/\/categories\/cat-1$/)

    const nameInput = page.locator('input[name="name"]')
    const descInput = page.locator('textarea[name="description"]')

    await expect(nameInput).toHaveValue('Groceries')
    await expect(descInput).toHaveValue('Supermarket and fresh produce')

    await nameInput.fill('Organic Groceries')
    await descInput.fill('Farmers market and organic foods')
    await page.getByRole('button', { name: 'Select color Green' }).click()

    await page.getByRole('button', { name: 'Save Changes' }).click()

    await expect(page).toHaveURL(/\/categories$/)
    await expect(page.getByText('Category "Organic Groceries" updated successfully.')).toBeVisible()
    await expect(
      page.locator('tbody a.fw-medium', { hasText: 'Organic Groceries' })
    ).toBeVisible()

    const putReq = apiMock.getRequests().find((r) => r.method === 'PUT')
    expect(putReq.pathname).toMatch(/\/v1\/categories\/cat-1$/)
    expect(putReq.body.name).toBe('Organic Groceries')
    expect(putReq.body.color).toBe('#2fb344')
  })

  test('should confirm before deleting a single category from the list', async ({ page }) => {
    await setupCategoriesApi(page)
    await page.goto('/categories')

    // Open confirm dialog and cancel
    await page.getByRole('button', { name: 'Delete Dining' }).click()
    const dialog = page.locator('dialog[open]')
    await expect(dialog).toBeVisible()
    await expect(dialog).toContainText('Dining')
    await dialog.getByRole('button', { name: 'Cancel' }).click()
    await expect(dialog).not.toBeVisible()
    await expect(page.locator('tbody a.fw-medium', { hasText: 'Dining' })).toBeVisible()

    // Open confirm dialog and confirm deletion
    await page.getByRole('button', { name: 'Delete Dining' }).click()
    await expect(dialog).toBeVisible()
    await dialog.getByRole('button', { name: 'Delete' }).click()

    await expect(dialog).not.toBeVisible()
    await expect(page.getByText('Category "Dining" deleted successfully.')).toBeVisible()
    await expect(page.locator('tbody a.fw-medium', { hasText: 'Dining' })).not.toBeVisible()
    await expect(page.locator('tbody tr')).toHaveCount(2)
  })

  test('should support bulk selection and bulk deletion', async ({ page }) => {
    await setupCategoriesApi(page)
    await page.goto('/categories')

    await page.getByLabel('Select Groceries').check()
    await page.getByLabel('Select Utilities').check()

    await expect(page.getByText('2 categories selected')).toBeVisible()
    await page.getByRole('button', { name: 'Delete Selected' }).click()

    const dialog = page.locator('dialog[open]')
    await expect(dialog).toBeVisible()
    await expect(dialog).toContainText('2 selected categories')
    await dialog.getByRole('button', { name: 'Delete' }).click()

    await expect(page.getByText('2 categories deleted successfully.')).toBeVisible()
    await expect(page.locator('tbody tr')).toHaveCount(1)
    await expect(page.locator('tbody a.fw-medium', { hasText: 'Dining' })).toBeVisible()
  })

  test('should delete a category from the edit page', async ({ page }) => {
    await setupCategoriesApi(page)
    await page.goto('/categories/cat-2')

    await expect(page.locator('input[name="name"]')).toHaveValue('Utilities')
    await page.getByRole('button', { name: 'Delete' }).click()

    const dialog = page.locator('dialog[open]')
    await expect(dialog).toBeVisible()
    await dialog.getByRole('button', { name: 'Delete' }).click()

    await expect(page).toHaveURL(/\/categories$/)
    await expect(page.getByText('Category "Utilities" deleted successfully.')).toBeVisible()
    await expect(page.locator('tbody a.fw-medium', { hasText: 'Utilities' })).not.toBeVisible()
  })

  test('should export categories as CSV and JSON', async ({ page }) => {
    await setupCategoriesApi(page)
    await page.goto('/categories')

    await expect(page.locator('tbody tr')).toHaveCount(3)

    // Export CSV
    await page.getByRole('button', { name: 'Download' }).click()
    const [csvDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'CSV' }).click()
    ])
    expect(csvDownload.suggestedFilename()).toMatch(/^categories-\d{4}-\d{2}-\d{2}\.csv$/)
    const csvStream = await csvDownload.createReadStream()
    const csvChunks = []
    for await (const chunk of csvStream) {
      csvChunks.push(chunk)
    }
    const csvContent = Buffer.concat(csvChunks).toString('utf8')
    expect(csvContent).toContain('Author')
    expect(csvContent).toContain("Jack O'Neil")
    expect(csvContent).toContain('Samantha Carter')
    expect(csvContent).not.toContain('[object Object]')

    // Export JSON
    await page.getByRole('button', { name: 'Download' }).click()
    const [jsonDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'JSON' }).click()
    ])
    expect(jsonDownload.suggestedFilename()).toMatch(/^categories-\d{4}-\d{2}-\d{2}\.json$/)
  })

  test('should navigate to author user profile from category list and edit views', async ({
    page
  }) => {
    await setupCategoriesApi(page)
    await setupUsersApi(page)
    await page.goto('/categories')

    // Click author link in the categories table
    await page.getByRole('link', { name: 'Samantha Carter' }).click()
    await expect(page).toHaveURL(new RegExp(`/users/${FIXTURE_USERS.SAMANTHA_CARTER.id}$`))
    await expect(page.getByRole('heading', { name: 'Samantha Carter', level: 3 })).toBeVisible()
    await expect(page.locator('input[value="samantha.carter@sgc.example.com"]')).toBeVisible()
    await expect(page.locator('input[value="Major"]')).toBeVisible()

    // Navigate to category edit page and click author link in card footer
    await page.goto('/categories/cat-1')
    const authorLink = page.locator('.card-footer').getByRole('link', { name: "Jack O'Neil" })
    await expect(authorLink).toBeVisible()
    await authorLink.click()

    await expect(page).toHaveURL(new RegExp(`/users/${FIXTURE_USERS.JACK_ONEIL.id}$`))
    await expect(page.getByRole('heading', { name: "Jack O'Neil", level: 3 })).toBeVisible()
    await expect(page.locator('input[value="jack.oneil@sgc.example.com"]')).toBeVisible()
  })
})
