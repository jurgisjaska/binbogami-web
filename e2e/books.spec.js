import { test, expect } from '@playwright/test'
import { FIXTURE_USERS } from './fixtures/users.js'

const MOCK_JWT =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIwNWU3MjU3YS1iMjFjLTExZWUtOWE3YS01YWI3NWYwYzFjYWIiLCJleHAiOjQ3MzM1MTA0MDB9.signature'

const INITIAL_BOOKS = [
  {
    id: 'b0000000-0000-4000-8000-000000000001',
    name: 'SGC FY2026 Operations Ledger',
    description: 'Active Cheyenne Mountain Stargate Command operating budget',
    created_by: FIXTURE_USERS.JACK_ONEIL,
    created_at: '2026-01-01T08:00:00Z',
    updated_at: '2026-02-10T14:30:00Z',
    closed_at: null
  },
  {
    id: 'b0000000-0000-4000-8000-000000000002',
    name: 'Atlantis Expedition Supplies',
    description: 'Pegasus galaxy resupply and ZPM research expenditures',
    created_by: FIXTURE_USERS.SAMANTHA_CARTER,
    created_at: '2026-01-15T10:15:00Z',
    updated_at: null,
    closed_at: null
  },
  {
    id: 'b0000000-0000-4000-8000-000000000003',
    name: 'Abydos Mission Archive',
    description: 'Closed expedition ledger from initial Abydos reconnaissance',
    created_by: FIXTURE_USERS.DANIEL_JACKSON,
    created_at: '2024-03-01T09:00:00Z',
    updated_at: '2024-12-31T23:59:00Z',
    closed_at: '2024-12-31T23:59:00Z'
  },
  {
    id: 'b0000000-0000-4000-8000-000000000004',
    name: 'Chulak Alliance Fund',
    description: 'Completed Jaffa rebellion support disbursements',
    created_by: FIXTURE_USERS.TEALC,
    created_at: '2025-01-05T11:20:00Z',
    updated_at: '2025-11-20T16:45:00Z',
    closed_at: '2025-11-20T16:45:00Z'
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

const setupBooksApi = async (page, initialItems = INITIAL_BOOKS) => {
  let store = initialItems.map((item) => ({ ...item }))
  const requests = []

  await page.route('**/v1/books**', async (route) => {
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

    // Collection routes: /v1/books
    if (/\/v1\/books\/?$/.test(pathname)) {
      if (method === 'GET') {
        const status = url.searchParams.get('status') || 'active'
        const search = (url.searchParams.get('search') || '').trim().toLowerCase()
        const sort = url.searchParams.get('sort')
        const order = url.searchParams.get('order') || 'asc'
        const pageNum = Number(url.searchParams.get('page') || 1)
        const limit = Number(url.searchParams.get('limit') || 25)

        let filtered = store.filter((book) => {
          if (status === 'closed') return Boolean(book.closed_at)
          if (status === 'any') return true
          return !book.closed_at
        })

        if (search) {
          filtered = filtered.filter((book) => book.name.toLowerCase().includes(search))
        }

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
          id: `b0000000-0000-4000-8000-${String(Date.now()).slice(-12)}`,
          name: payload.name,
          description: payload.description ?? null,
          created_by: FIXTURE_USERS.JACK_ONEIL,
          created_at: '2026-03-01T12:00:00Z',
          updated_at: null,
          closed_at: null
        }
        store.unshift(created)
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ data: created })
        })
        return
      }
    }

    // Close route: /v1/books/:id/close
    const closeMatch = pathname.match(/\/v1\/books\/([^/]+)\/close$/)
    if (closeMatch && method === 'POST') {
      const id = closeMatch[1]
      const index = store.findIndex((item) => item.id === id)
      if (index === -1) {
        await route.fulfill({
          status: 404,
          contentType: 'application/json',
          body: JSON.stringify({ message: 'book not found' })
        })
        return
      }
      if (store[index].closed_at) {
        await route.fulfill({
          status: 422,
          contentType: 'application/json',
          body: JSON.stringify({ message: 'book already closed' })
        })
        return
      }
      const now = '2026-04-01T18:00:00Z'
      store[index] = {
        ...store[index],
        closed_at: now,
        updated_at: now
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: store[index] })
      })
      return
    }

    // Item routes: /v1/books/:id
    const idMatch = pathname.match(/\/v1\/books\/([^/]+)$/)
    if (idMatch) {
      const id = idMatch[1]
      const index = store.findIndex((item) => item.id === id)

      if (method === 'GET') {
        if (index === -1) {
          await route.fulfill({
            status: 404,
            contentType: 'application/json',
            body: JSON.stringify({ message: 'book not found' })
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
            body: JSON.stringify({ message: 'book not found' })
          })
          return
        }
        const payload = JSON.parse(request.postData())
        store[index] = {
          ...store[index],
          name: payload.name,
          description: payload.description ?? null,
          updated_at: '2026-03-02T15:00:00Z'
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
            body: JSON.stringify({ message: 'book not found' })
          })
          return
        }
        const [deleted] = store.splice(index, 1)
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ data: deleted })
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

test.describe('Books Tabbed List & CRUD Flows', () => {
  test.beforeEach(async ({ page }) => {
    await authenticatePage(page)
  })

  test('should lazy-load only the active tab and defer closed books until tab is opened', async ({
    page
  }) => {
    const apiMock = await setupBooksApi(page)
    await page.goto('/books')

    const openTab = page.getByRole('tab', { name: 'Open', exact: true })
    const closedTab = page.getByRole('tab', { name: 'Closed', exact: true })

    await expect(openTab).toHaveText('Open')
    await expect(closedTab).toHaveText('Closed')
    await expect(openTab).toHaveAttribute('aria-selected', 'true')
    await expect(closedTab).toHaveAttribute('aria-selected', 'false')

    const openPanel = page.getByRole('tabpanel', { name: /Open/ })
    await expect(openPanel.getByRole('heading', { name: 'Open Books', level: 3 })).toBeVisible()
    await expect(
      openPanel.locator('tbody a.fw-medium', { hasText: 'SGC FY2026 Operations Ledger' })
    ).toBeVisible()
    await expect(
      openPanel.locator('tbody a.fw-medium', { hasText: 'Atlantis Expedition Supplies' })
    ).toBeVisible()

    // Closed books must NOT have been fetched yet
    const closedGetsInitial = apiMock
      .getRequests()
      .filter((r) => r.method === 'GET' && r.searchParams.status === 'closed')
    expect(closedGetsInitial).toHaveLength(0)

    const activeGetsInitial = apiMock
      .getRequests()
      .filter((r) => r.method === 'GET' && r.searchParams.status === 'active')
    expect(activeGetsInitial).toHaveLength(1)

    // Moving keyboard focus to Closed tab with ArrowRight must NOT auto-load it (manual activation)
    await openTab.focus()
    await page.keyboard.press('ArrowRight')
    await expect(closedTab).toBeFocused()
    await expect(closedTab).toHaveAttribute('aria-selected', 'false')
    expect(
      apiMock.getRequests().filter((r) => r.method === 'GET' && r.searchParams.status === 'closed')
    ).toHaveLength(0)

    // Activating Closed tab with Enter loads closed books
    await page.keyboard.press('Enter')
    await expect(closedTab).toHaveAttribute('aria-selected', 'true')

    const closedPanel = page.getByRole('tabpanel', { name: /Closed/ })
    await expect(closedPanel.getByRole('heading', { name: 'Closed Books', level: 3 })).toBeVisible()
    await expect(
      closedPanel.locator('tbody a.fw-medium', { hasText: 'Abydos Mission Archive' })
    ).toBeVisible()
    await expect(
      closedPanel.locator('tbody a.fw-medium', { hasText: 'Chulak Alliance Fund' })
    ).toBeVisible()
    await expect(closedPanel.getByRole('button', { name: 'Closed At' })).toBeVisible()

    expect(
      apiMock.getRequests().filter((r) => r.method === 'GET' && r.searchParams.status === 'closed')
    ).toHaveLength(1)

    // Switching back and forth between already-opened tabs preserves state without refetching
    await openTab.click()
    await expect(openPanel).toBeVisible()
    await closedTab.click()
    await expect(closedPanel).toBeVisible()

    expect(
      apiMock.getRequests().filter((r) => r.method === 'GET' && r.searchParams.status === 'active')
    ).toHaveLength(1)
    expect(
      apiMock.getRequests().filter((r) => r.method === 'GET' && r.searchParams.status === 'closed')
    ).toHaveLength(1)
  })

  test('should support searching and sorting independently within open and closed tabs', async ({
    page
  }) => {
    await setupBooksApi(page)
    await page.goto('/books')

    const openPanel = page.getByRole('tabpanel', { name: /Open/ })
    await expect(openPanel.locator('tbody tr')).toHaveCount(2)

    // Sort open books by Name
    const openNameSort = openPanel.getByRole('button', { name: 'Name' })
    await openNameSort.click()
    await expect(openPanel.locator('tbody tr').first()).toContainText(
      'Atlantis Expedition Supplies'
    )
    await openNameSort.click()
    await expect(openPanel.locator('tbody tr').first()).toContainText(
      'SGC FY2026 Operations Ledger'
    )

    // Search open books and test empty search state
    const openSearch = openPanel.getByPlaceholder('Search...')
    await openSearch.fill('Atlantis')
    await expect(openPanel.locator('tbody tr')).toHaveCount(1)
    await expect(
      openPanel.locator('tbody a.fw-medium', { hasText: 'Atlantis Expedition Supplies' })
    ).toBeVisible()

    await openSearch.fill('Ori-nonexistent')
    await expect(openPanel.getByText('No books match "Ori-nonexistent".')).toBeVisible()
    await openPanel.getByRole('button', { name: 'Clear search' }).click()
    await expect(openPanel.locator('tbody tr')).toHaveCount(2)

    // Switch to Closed tab and sort by Closed At
    await page.getByRole('tab', { name: /Closed/ }).click()
    const closedPanel = page.getByRole('tabpanel', { name: /Closed/ })
    await expect(closedPanel.locator('tbody tr')).toHaveCount(2)

    const closedAtSort = closedPanel.getByRole('button', { name: 'Closed At' })
    await closedAtSort.click()
    await expect(closedPanel.locator('tbody tr').first()).toContainText('Abydos Mission Archive')
    await closedAtSort.click()
    await expect(closedPanel.locator('tbody tr').first()).toContainText('Chulak Alliance Fund')
  })

  test('should validate form and create a new book', async ({ page }) => {
    const apiMock = await setupBooksApi(page)
    await page.goto('/books')

    await page.getByRole('link', { name: 'Create Book' }).click()
    await expect(page).toHaveURL(/\/books\/new$/)
    await expect(page.getByRole('heading', { name: 'Create Book', level: 3 })).toBeVisible()

    const nameInput = page.locator('input[name="name"]')
    const descInput = page.locator('textarea[name="description"]')

    // Required validation
    await page.getByRole('button', { name: 'Create Book' }).click()
    await expect(page.getByText('Book name is required.')).toBeVisible()
    await expect(nameInput).toHaveAttribute('aria-invalid', 'true')

    // Min length validation
    await nameInput.fill('SG')
    await expect(page.getByText('Book name must be at least 3 characters.')).toBeVisible()

    // Valid values
    await nameInput.fill('Destiny Deep Space Ledger')
    await expect(page.getByText('Book name must be at least 3 characters.')).not.toBeVisible()
    await expect(nameInput).toHaveAttribute('aria-invalid', 'false')
    await descInput.fill('Ancient starship resource accounting')

    await page.getByRole('button', { name: 'Create Book' }).click()
    await expect(page).toHaveURL(/\/books$/)
    await expect(
      page.getByText('Book "Destiny Deep Space Ledger" created successfully.')
    ).toBeVisible()
    await expect(
      page.locator('tbody a.fw-medium', { hasText: 'Destiny Deep Space Ledger' })
    ).toBeVisible()

    const postReq = apiMock.getRequests().find((r) => r.method === 'POST')
    expect(postReq.body).toEqual({
      name: 'Destiny Deep Space Ledger',
      description: 'Ancient starship resource accounting'
    })
  })

  test('should edit an existing book and save changes', async ({ page }) => {
    const apiMock = await setupBooksApi(page)
    await page.goto('/books')

    await page.getByRole('link', { name: 'Edit SGC FY2026 Operations Ledger' }).click()
    await expect(page).toHaveURL(/\/books\/b0000000-0000-4000-8000-000000000001$/)

    const nameInput = page.locator('input[name="name"]')
    const descInput = page.locator('textarea[name="description"]')

    await expect(nameInput).toHaveValue('SGC FY2026 Operations Ledger')
    await expect(descInput).toHaveValue('Active Cheyenne Mountain Stargate Command operating budget')
    await expect(page.locator('.card-footer')).toContainText('Open')

    await nameInput.fill('SGC FY2026 Command Budget')
    await descInput.fill('Updated Cheyenne Mountain operating budget')

    await page.getByRole('button', { name: 'Save Changes' }).click()

    await expect(page).toHaveURL(/\/books$/)
    await expect(
      page.getByText('Book "SGC FY2026 Command Budget" updated successfully.')
    ).toBeVisible()
    await expect(
      page.locator('tbody a.fw-medium', { hasText: 'SGC FY2026 Command Budget' })
    ).toBeVisible()

    const putReq = apiMock.getRequests().find((r) => r.method === 'PUT')
    expect(putReq.pathname).toMatch(/\/v1\/books\/b0000000-0000-4000-8000-000000000001$/)
    expect(putReq.body).toEqual({
      name: 'SGC FY2026 Command Budget',
      description: 'Updated Cheyenne Mountain operating budget'
    })
  })

  test('should close an open book from the list and refresh closed tab only when opened', async ({
    page
  }) => {
    const apiMock = await setupBooksApi(page)
    await page.goto('/books')

    const openPanel = page.getByRole('tabpanel', { name: /Open/ })
    await expect(openPanel.locator('tbody tr')).toHaveCount(2)

    // Open confirm dialog and cancel
    await openPanel.getByRole('button', { name: 'Close Atlantis Expedition Supplies' }).click()
    const dialog = page.locator('dialog[open]')
    await expect(dialog).toBeVisible()
    await expect(dialog).toContainText('Atlantis Expedition Supplies')
    await dialog.getByRole('button', { name: 'Cancel' }).click()
    await expect(dialog).not.toBeVisible()
    await expect(openPanel.locator('tbody tr')).toHaveCount(2)

    // Confirm closing the book
    await openPanel.getByRole('button', { name: 'Close Atlantis Expedition Supplies' }).click()
    await expect(dialog).toBeVisible()
    await dialog.getByRole('button', { name: 'Close Book' }).click()

    await expect(dialog).not.toBeVisible()
    await expect(
      page.getByText('Book "Atlantis Expedition Supplies" closed successfully.')
    ).toBeVisible()
    await expect(openPanel.locator('tbody tr')).toHaveCount(1)

    // Closed tab still hasn't been opened, so still 0 closed requests
    expect(
      apiMock.getRequests().filter((r) => r.method === 'GET' && r.searchParams.status === 'closed')
    ).toHaveLength(0)

    // Now open the Closed tab and verify the newly closed book appears
    await page.getByRole('tab', { name: /Closed/ }).click()
    const closedPanel = page.getByRole('tabpanel', { name: /Closed/ })
    await expect(closedPanel.locator('tbody tr')).toHaveCount(3)
    await expect(
      closedPanel.locator('tbody a.fw-medium', { hasText: 'Atlantis Expedition Supplies' })
    ).toBeVisible()

    // Switch back to Open, close the remaining open book, verify Closed tab does not fetch until reopened
    await page.getByRole('tab', { name: /Open/ }).click()
    await openPanel.getByRole('button', { name: 'Close SGC FY2026 Operations Ledger' }).click()
    await page.locator('dialog[open]').getByRole('button', { name: 'Close Book' }).click()
    await expect(openPanel.getByText('No open books found yet.')).toBeVisible()

    // Still only 1 closed GET so far (not refetched while hidden)
    expect(
      apiMock.getRequests().filter((r) => r.method === 'GET' && r.searchParams.status === 'closed')
    ).toHaveLength(1)

    // Reopening Closed tab refreshes stale data and shows all 4 closed books
    await page.getByRole('tab', { name: /Closed/ }).click()
    await expect(closedPanel.locator('tbody tr')).toHaveCount(4)
    expect(
      apiMock.getRequests().filter((r) => r.method === 'GET' && r.searchParams.status === 'closed')
    ).toHaveLength(2)
  })

  test('should close an open book from the edit page and hide Close Book on closed books', async ({
    page
  }) => {
    await setupBooksApi(page)

    // Closed book edit page should not offer Close Book button
    await page.goto('/books/b0000000-0000-4000-8000-000000000003')
    await expect(page.locator('input[name="name"]')).toHaveValue('Abydos Mission Archive')
    await expect(page.locator('.card-footer')).toContainText('Closed')
    await expect(page.getByRole('button', { name: 'Close Book' })).not.toBeVisible()

    // Open book edit page allows closing the book
    await page.goto('/books/b0000000-0000-4000-8000-000000000002')
    await expect(page.locator('input[name="name"]')).toHaveValue('Atlantis Expedition Supplies')
    await page.getByRole('button', { name: 'Close Book' }).click()

    const dialog = page.locator('dialog[open]')
    await expect(dialog).toBeVisible()
    await dialog.getByRole('button', { name: 'Close Book' }).click()

    await expect(page).toHaveURL(/\/books$/)
    await expect(
      page.getByText('Book "Atlantis Expedition Supplies" closed successfully.')
    ).toBeVisible()
  })

  test('should delete single and bulk books and delete from edit page', async ({ page }) => {
    await setupBooksApi(page)
    await page.goto('/books')

    const openPanel = page.getByRole('tabpanel', { name: /Open/ })

    // Bulk delete on Open tab
    await openPanel.getByLabel('Select SGC FY2026 Operations Ledger').check()
    await openPanel.getByLabel('Select Atlantis Expedition Supplies').check()
    await expect(openPanel.getByText('2 books selected')).toBeVisible()
    await openPanel.getByRole('button', { name: 'Delete Selected' }).click()

    const dialog = page.locator('dialog[open]')
    await expect(dialog).toBeVisible()
    await expect(dialog).toContainText('2 selected books')
    await dialog.getByRole('button', { name: 'Delete' }).click()

    await expect(page.getByText('2 books deleted successfully.')).toBeVisible()
    await expect(openPanel.getByText('No open books found yet.')).toBeVisible()

    // Single delete on Closed tab
    await page.getByRole('tab', { name: /Closed/ }).click()
    const closedPanel = page.getByRole('tabpanel', { name: /Closed/ })
    await closedPanel.getByRole('button', { name: 'Delete Chulak Alliance Fund' }).click()
    await expect(dialog).toBeVisible()
    await dialog.getByRole('button', { name: 'Delete' }).click()

    await expect(page.getByText('Book "Chulak Alliance Fund" deleted successfully.')).toBeVisible()
    await expect(closedPanel.locator('tbody tr')).toHaveCount(1)

    // Delete from edit page
    await page.goto('/books/b0000000-0000-4000-8000-000000000003')
    await expect(page.locator('input[name="name"]')).toHaveValue('Abydos Mission Archive')
    await page.getByRole('button', { name: 'Delete' }).click()
    await expect(dialog).toBeVisible()
    await dialog.getByRole('button', { name: 'Delete' }).click()

    await expect(page).toHaveURL(/\/books$/)
    await expect(page.getByText('Book "Abydos Mission Archive" deleted successfully.')).toBeVisible()
  })

  test('should export open and closed books as CSV and JSON', async ({ page }) => {
    await setupBooksApi(page)
    await page.goto('/books')

    const openPanel = page.getByRole('tabpanel', { name: /Open/ })
    await expect(openPanel.locator('tbody tr')).toHaveCount(2)

    await openPanel.getByRole('button', { name: 'Download' }).click()
    const [openCsv] = await Promise.all([
      page.waitForEvent('download'),
      openPanel.getByRole('button', { name: 'CSV' }).click()
    ])
    expect(openCsv.suggestedFilename()).toMatch(/^open-books-\d{4}-\d{2}-\d{2}\.csv$/)
    const csvChunks = []
    for await (const chunk of await openCsv.createReadStream()) {
      csvChunks.push(chunk)
    }
    const csvContent = Buffer.concat(csvChunks).toString('utf8')
    expect(csvContent).toContain("Jack O'Neil")
    expect(csvContent).toContain('Samantha Carter')
    expect(csvContent).not.toContain('[object Object]')

    await page.getByRole('tab', { name: /Closed/ }).click()
    const closedPanel = page.getByRole('tabpanel', { name: /Closed/ })
    await expect(closedPanel.locator('tbody tr')).toHaveCount(2)

    await closedPanel.getByRole('button', { name: 'Download' }).click()
    const [closedJson] = await Promise.all([
      page.waitForEvent('download'),
      closedPanel.getByRole('button', { name: 'JSON' }).click()
    ])
    expect(closedJson.suggestedFilename()).toMatch(/^closed-books-\d{4}-\d{2}-\d{2}\.json$/)
  })

  test('should navigate to author user profile from books list and edit views', async ({ page }) => {
    await setupBooksApi(page)
    await setupUsersApi(page)
    await page.goto('/books')

    const openPanel = page.getByRole('tabpanel', { name: /Open/ })
    await openPanel.getByRole('link', { name: 'Samantha Carter' }).click()
    await expect(page).toHaveURL(new RegExp(`/users/${FIXTURE_USERS.SAMANTHA_CARTER.id}$`))
    await expect(page.getByRole('heading', { name: 'Samantha Carter', level: 3 })).toBeVisible()

    await page.goto('/books/b0000000-0000-4000-8000-000000000001')
    const authorLink = page.locator('.card-footer').getByRole('link', { name: "Jack O'Neil" })
    await expect(authorLink).toBeVisible()
    await authorLink.click()
    await expect(page).toHaveURL(new RegExp(`/users/${FIXTURE_USERS.JACK_ONEIL.id}$`))
  })
})
