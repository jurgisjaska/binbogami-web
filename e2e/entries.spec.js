import { test, expect } from '@playwright/test'
import { FIXTURE_USERS } from './fixtures/users.js'

const MOCK_JWT =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIwNWU3MjU3YS1iMjFjLTExZWUtOWE3YS01YWI3NWYwYzFjYWIiLCJleHAiOjQ3MzM1MTA0MDB9.signature'

const FIXTURE_BOOKS = {
  YEAR_2026: {
    id: '7b3a1f90-2c4d-4e5f-8a1b-9c0d1e2f3a4b',
    name: 'Year 2026',
    description: 'The book for year of 2026',
    created_at: '2026-01-01T16:46:32Z',
    updated_at: null,
    closed_at: null
  },
  YEAR_2025: {
    id: '5e6f7a8b-9c0d-4e1f-b2a3-4b5c6d7e8f9a',
    name: 'Year 2025',
    description: 'The book for year of 2025',
    created_at: '2025-01-12T16:46:42Z',
    updated_at: null,
    closed_at: '2026-01-13T16:46:52Z'
  }
}

const FIXTURE_CATEGORIES = {
  ARTIFACT_RESEARCH: {
    id: 'f9e8d7c6-b5a4-4321-80f1-e2d3c4b5a697',
    name: 'Artifact Research',
    description: 'Tools and resources for archaeological analysis',
    color: '#2196F3',
    icon: 'microscope',
    created_at: '2024-01-15T09:15:00Z',
    updated_at: null
  },
  MESS_HALL: {
    id: '01234567-89ab-4cde-a012-34567890abcd',
    name: 'Mess Hall Provisions',
    description: 'Candles and Jaffa cakes',
    color: '#FF9800',
    icon: 'utensils',
    created_at: '2024-01-15T11:45:00Z',
    updated_at: null
  },
  MISSION_SUPPLIES: {
    id: 'd4c3b2a1-0e9f-48d7-b6c5-a4b3c2d1e0f9',
    name: 'Mission Supplies',
    description: 'P90 ammo, C4, and standard issue gear',
    color: '#4CAF50',
    icon: 'boxes-stacked',
    created_at: '2024-01-15T08:30:00Z',
    updated_at: null
  }
}

const FIXTURE_LOCATIONS = {
  GATE_ROOM: {
    id: 'e0000000-0000-4000-8000-000000000002',
    name: 'Gate Room (Sub-Level 28)',
    description: 'Stargate Operation Room',
    address: 'Sub-Level 28, Cheyenne Mountain Complex, CO, USA',
    created_at: '2024-01-11T11:00:00Z',
    updated_at: null
  },
  BETA_SITE: {
    id: 'e0000000-0000-4000-8000-000000000004',
    name: 'Beta Site',
    description: 'Secondary backup off-world facility',
    address: 'P4X-639 Sector 4',
    created_at: '2024-01-15T14:00:00Z',
    updated_at: null
  },
  AREA_51: {
    id: 'e0000000-0000-4000-8000-000000000006',
    name: 'Area 51 Groom Lake Facility',
    description: 'Top secret alien technology study lab',
    address: 'Groom Lake Rd, Rachel, NV 89001, USA',
    created_at: '2024-01-20T08:00:00Z',
    updated_at: null
  }
}

const INITIAL_ENTRIES = [
  {
    id: '10000000-0000-4000-8000-000000000001',
    amount: 9600.42,
    description: 'P90 5.7x28mm ammunition crates (5000 rounds)',
    book: FIXTURE_BOOKS.YEAR_2026,
    category: FIXTURE_CATEGORIES.MISSION_SUPPLIES,
    location: FIXTURE_LOCATIONS.GATE_ROOM,
    created_by: FIXTURE_USERS.SAMANTHA_CARTER,
    created_at: '2026-01-03T09:00:00Z',
    updated_at: null,
    deleted_at: null
  },
  {
    id: '10000000-0000-4000-8000-000000000002',
    amount: -3128.02,
    description: 'Titanium-trinium alloy iris replacement credit',
    book: FIXTURE_BOOKS.YEAR_2025,
    category: FIXTURE_CATEGORIES.ARTIFACT_RESEARCH,
    location: FIXTURE_LOCATIONS.AREA_51,
    created_by: FIXTURE_USERS.JACK_ONEIL,
    created_at: '2026-01-15T15:42:00Z',
    updated_at: null,
    deleted_at: null
  },
  {
    id: '10000000-0000-4000-8000-000000000003',
    amount: 471.2,
    description: null,
    book: FIXTURE_BOOKS.YEAR_2026,
    category: FIXTURE_CATEGORIES.MESS_HALL,
    location: FIXTURE_LOCATIONS.BETA_SITE,
    created_by: FIXTURE_USERS.TEALC,
    created_at: '2026-01-21T18:03:00Z',
    updated_at: null,
    deleted_at: null
  }
]

const authenticatePage = async (page) => {
  await page.addInitScript(
    ({ token, user }) => {
      localStorage.setItem('binbogami_token', token)
      localStorage.setItem('binbogami_user', JSON.stringify(user))
    },
    { token: MOCK_JWT, user: FIXTURE_USERS.JACK_ONEIL }
  )
}

const setupRelatedApis = async (page) => {
  const usersById = Object.fromEntries(Object.values(FIXTURE_USERS).map((u) => [u.id, u]))
  const booksById = Object.fromEntries(Object.values(FIXTURE_BOOKS).map((b) => [b.id, b]))
  const categoriesById = Object.fromEntries(Object.values(FIXTURE_CATEGORIES).map((c) => [c.id, c]))
  const locationsById = Object.fromEntries(Object.values(FIXTURE_LOCATIONS).map((l) => [l.id, l]))

  await page.route('**/v1/users/*', async (route) => {
    const id = new URL(route.request().url()).pathname.split('/').pop()
    const matched = usersById[id]
    await route.fulfill({
      status: matched ? 200 : 404,
      contentType: 'application/json',
      body: JSON.stringify(matched ? { data: matched } : { message: 'user not found' })
    })
  })

  await page.route('**/v1/books**', async (route) => {
    const url = new URL(route.request().url())
    const pathname = url.pathname
    if (/\/v1\/books\/?$/.test(pathname)) {
      const status = url.searchParams.get('status') || 'active'
      const list = Object.values(FIXTURE_BOOKS).filter((book) => {
        if (status === 'closed') return Boolean(book.closed_at)
        if (status === 'any') return true
        return !book.closed_at
      })
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          data: list,
          metadata: { page: 1, pages: 1, limit: 100, total: list.length }
        })
      })
      return
    }
    const id = pathname.split('/').pop()
    const matched = booksById[id]
    await route.fulfill({
      status: matched ? 200 : 404,
      contentType: 'application/json',
      body: JSON.stringify(matched ? { data: matched } : { message: 'book not found' })
    })
  })

  await page.route('**/v1/categories**', async (route) => {
    const url = new URL(route.request().url())
    const pathname = url.pathname
    if (/\/v1\/categories\/?$/.test(pathname)) {
      const list = Object.values(FIXTURE_CATEGORIES)
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          data: list,
          metadata: { page: 1, pages: 1, limit: 100, total: list.length }
        })
      })
      return
    }
    const id = pathname.split('/').pop()
    const matched = categoriesById[id]
    await route.fulfill({
      status: matched ? 200 : 404,
      contentType: 'application/json',
      body: JSON.stringify(matched ? { data: matched } : { message: 'category not found' })
    })
  })

  await page.route('**/v1/locations**', async (route) => {
    const url = new URL(route.request().url())
    const pathname = url.pathname
    if (/\/v1\/locations\/?$/.test(pathname)) {
      const list = Object.values(FIXTURE_LOCATIONS)
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          data: list,
          metadata: { page: 1, pages: 1, limit: 100, total: list.length }
        })
      })
      return
    }
    const id = pathname.split('/').pop()
    const matched = locationsById[id]
    await route.fulfill({
      status: matched ? 200 : 404,
      contentType: 'application/json',
      body: JSON.stringify(matched ? { data: matched } : { message: 'location not found' })
    })
  })
}

const setupEntriesApi = async (page, initialItems = INITIAL_ENTRIES) => {
  let store = initialItems.map((item) => ({ ...item }))
  const requests = []
  const booksById = Object.fromEntries(Object.values(FIXTURE_BOOKS).map((b) => [b.id, b]))
  const categoriesById = Object.fromEntries(Object.values(FIXTURE_CATEGORIES).map((c) => [c.id, c]))
  const locationsById = Object.fromEntries(Object.values(FIXTURE_LOCATIONS).map((l) => [l.id, l]))

  await page.route('**/v1/entries**', async (route) => {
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

    if (/\/v1\/entries\/?$/.test(pathname)) {
      if (method === 'GET') {
        const search = (url.searchParams.get('search') || '').trim().toLowerCase()
        const sort = url.searchParams.get('sort')
        const order = url.searchParams.get('order') || 'asc'
        const pageNum = Number(url.searchParams.get('page') || 1)
        const limit = Number(url.searchParams.get('limit') || 25)

        let filtered = store.filter((entry) => {
          if (!search) return true
          return (entry.description || '').toLowerCase().includes(search)
        })

        if (sort) {
          filtered = [...filtered].sort((a, b) => {
            if (sort === 'amount') {
              return order === 'desc' ? b.amount - a.amount : a.amount - b.amount
            }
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
        const book = booksById[payload.book_id]
        if (!book) {
          await route.fulfill({
            status: 422,
            contentType: 'application/json',
            body: JSON.stringify({ message: 'book not found' })
          })
          return
        }
        if (book.closed_at) {
          await route.fulfill({
            status: 422,
            contentType: 'application/json',
            body: JSON.stringify({ message: 'book is closed' })
          })
          return
        }
        const created = {
          id: `10000000-0000-4000-8000-${String(Date.now()).slice(-12)}`,
          amount: Number(payload.amount),
          description: payload.description ?? null,
          book,
          category: categoriesById[payload.category_id] || null,
          location: locationsById[payload.location_id] || null,
          created_by: FIXTURE_USERS.JACK_ONEIL,
          created_at: '2026-03-01T12:00:00Z',
          updated_at: null,
          deleted_at: null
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

    const idMatch = pathname.match(/\/v1\/entries\/([^/]+)$/)
    if (idMatch) {
      const id = idMatch[1]
      const index = store.findIndex((item) => item.id === id)

      if (method === 'GET') {
        if (index === -1) {
          await route.fulfill({
            status: 404,
            contentType: 'application/json',
            body: JSON.stringify({ message: 'entry not found' })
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
            body: JSON.stringify({ message: 'entry not found' })
          })
          return
        }
        if (store[index].book?.closed_at) {
          await route.fulfill({
            status: 422,
            contentType: 'application/json',
            body: JSON.stringify({ message: 'book is closed' })
          })
          return
        }
        const payload = JSON.parse(request.postData())
        const targetBook = booksById[payload.book_id]
        if (!targetBook || targetBook.closed_at) {
          await route.fulfill({
            status: 422,
            contentType: 'application/json',
            body: JSON.stringify({ message: 'book is closed' })
          })
          return
        }
        store[index] = {
          ...store[index],
          amount: Number(payload.amount),
          description: payload.description ?? null,
          book: targetBook,
          category: categoriesById[payload.category_id] || store[index].category,
          location: locationsById[payload.location_id] || store[index].location,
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
            body: JSON.stringify({ message: 'entry not found' })
          })
          return
        }
        if (store[index].book?.closed_at) {
          await route.fulfill({
            status: 422,
            contentType: 'application/json',
            body: JSON.stringify({ message: 'book is closed' })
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

test.describe('Entries List Flows', () => {
  test.beforeEach(async ({ page }) => {
    await authenticatePage(page)
  })

  test('should display hydrated entry columns, amounts, badges, and links', async ({ page }) => {
    await setupEntriesApi(page)
    await page.goto('/entries')

    await expect(page.getByRole('heading', { name: 'Entries', level: 3 })).toBeVisible()
    await expect(page.getByText('3 entries')).toBeVisible()

    // Verify table fits inside container without horizontal overflow at desktop viewport
    const overflow = await page.locator('.table-responsive').evaluate((el) => ({
      scrollWidth: el.scrollWidth,
      clientWidth: el.clientWidth
    }))
    expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.clientWidth)

    // Verify all expected column headers exist
    const headers = page.locator('thead th')
    await expect(headers.filter({ hasText: 'Description' })).toBeVisible()
    await expect(headers.filter({ hasText: 'Amount' })).toBeVisible()
    await expect(headers.filter({ hasText: 'Book' })).toBeVisible()
    await expect(headers.filter({ hasText: 'Category' })).toBeVisible()
    await expect(headers.filter({ hasText: 'Location' })).toBeVisible()
    await expect(headers.filter({ hasText: 'Author' })).toBeVisible()
    await expect(headers.filter({ hasText: 'Created At' })).toBeVisible()

    // First entry row: full hydrated data
    const firstRow = page.locator('tbody tr').nth(0)
    await expect(
      firstRow.getByRole('link', {
        name: 'P90 5.7x28mm ammunition crates (5000 rounds)',
        exact: true
      })
    ).toHaveAttribute('href', `/entries/${INITIAL_ENTRIES[0].id}`)
    await expect(firstRow).toContainText('9,600.42')
    await expect(firstRow.getByRole('link', { name: 'Year 2026' })).toHaveAttribute(
      'href',
      `/books/${FIXTURE_BOOKS.YEAR_2026.id}`
    )
    await expect(firstRow.getByRole('link', { name: 'Mission Supplies' })).toHaveAttribute(
      'href',
      `/categories/${FIXTURE_CATEGORIES.MISSION_SUPPLIES.id}`
    )
    await expect(firstRow.getByRole('link', { name: 'Gate Room (Sub-Level 28)' })).toHaveAttribute(
      'href',
      `/locations/${FIXTURE_LOCATIONS.GATE_ROOM.id}`
    )
    await expect(firstRow.getByRole('link', { name: 'Samantha Carter' })).toHaveAttribute(
      'href',
      `/users/${FIXTURE_USERS.SAMANTHA_CARTER.id}`
    )

    // Second entry row: negative amount and closed book badge
    const secondRow = page.locator('tbody tr').nth(1)
    await expect(secondRow).toContainText('-3,128.02')
    await expect(secondRow.getByRole('link', { name: 'Year 2025' })).toBeVisible()
    await expect(secondRow.locator('.badge', { hasText: 'Closed' })).toBeVisible()
    await expect(secondRow.getByRole('link', { name: "Jack O'Neil" })).toHaveAttribute(
      'href',
      `/users/${FIXTURE_USERS.JACK_ONEIL.id}`
    )

    // Third entry row: null description fallback and 2-decimal formatting
    const thirdRow = page.locator('tbody tr').nth(2)
    await expect(thirdRow.getByRole('link', { name: 'No description' })).toHaveAttribute(
      'href',
      `/entries/${INITIAL_ENTRIES[2].id}`
    )
    await expect(thirdRow).toContainText('471.20')
    await expect(thirdRow.getByRole('link', { name: "Teal'c Chulak" })).toHaveAttribute(
      'href',
      `/users/${FIXTURE_USERS.TEALC.id}`
    )
  })

  test('should sort by amount, description, and created at, and support search', async ({
    page
  }) => {
    await setupEntriesApi(page)
    await page.goto('/entries')

    // Sort by Amount ascending, then descending
    const amountSortBtn = page.getByRole('button', { name: 'Amount' })
    const amountHeader = page.locator('thead th', { hasText: 'Amount' })
    await expect(amountHeader).not.toHaveAttribute('aria-sort')

    await amountSortBtn.click()
    await expect(amountHeader).toHaveAttribute('aria-sort', 'ascending')
    await expect(page.locator('tbody tr').first()).toContainText('-3,128.02')

    await amountSortBtn.click()
    await expect(amountHeader).toHaveAttribute('aria-sort', 'descending')
    await expect(page.locator('tbody tr').first()).toContainText('9,600.42')

    // Sort by Created At descending
    const createdAtSortBtn = page.getByRole('button', { name: 'Created At' })
    await createdAtSortBtn.click()
    await createdAtSortBtn.click()
    await expect(page.locator('tbody tr').first()).toContainText('471.20')
    await expect(amountHeader).not.toHaveAttribute('aria-sort')

    // Search entries and clear search
    const searchInput = page.getByPlaceholder('Search...')
    await searchInput.fill('ammunition')
    await expect(page.locator('tbody tr')).toHaveCount(1)
    await expect(page.locator('tbody tr').first()).toContainText('9,600.42')

    await searchInput.fill('nonexistent-goauld')
    await expect(page.getByText('No entries match "nonexistent-goauld".')).toBeVisible()
    await page.getByRole('button', { name: 'Clear search' }).click()
    await expect(page.locator('tbody tr')).toHaveCount(3)
  })

  test('should navigate to related hydrated book, category, location, and author pages', async ({
    page
  }) => {
    await setupEntriesApi(page)
    await setupRelatedApis(page)
    await page.goto('/entries')

    // Navigate to Book
    await page.getByRole('link', { name: 'Year 2026' }).first().click()
    await expect(page).toHaveURL(new RegExp(`/books/${FIXTURE_BOOKS.YEAR_2026.id}$`))

    // Navigate to Category
    await page.goto('/entries')
    await page.getByRole('link', { name: 'Mission Supplies' }).click()
    await expect(page).toHaveURL(new RegExp(`/categories/${FIXTURE_CATEGORIES.MISSION_SUPPLIES.id}$`))

    // Navigate to Location
    await page.goto('/entries')
    await page.getByRole('link', { name: 'Gate Room (Sub-Level 28)' }).click()
    await expect(page).toHaveURL(new RegExp(`/locations/${FIXTURE_LOCATIONS.GATE_ROOM.id}$`))

    // Navigate to Author Profile
    await page.goto('/entries')
    await page.getByRole('link', { name: 'Samantha Carter' }).click()
    await expect(page).toHaveURL(new RegExp(`/users/${FIXTURE_USERS.SAMANTHA_CARTER.id}$`))
    await expect(page.getByRole('heading', { name: 'Samantha Carter', level: 3 })).toBeVisible()
  })

  test('should support single delete, closed-book error handling, and bulk delete', async ({
    page
  }) => {
    await setupEntriesApi(page)
    await page.goto('/entries')

    // Delete entry belonging to closed book shows API error
    await page
      .getByRole('button', { name: 'Delete Titanium-trinium alloy iris replacement credit' })
      .click()
    const dialog = page.locator('dialog[open]')
    await expect(dialog).toBeVisible()
    await expect(dialog).toContainText('Titanium-trinium alloy iris replacement credit')
    await dialog.getByRole('button', { name: 'Delete' }).click()
    await expect(page.getByText('book is closed')).toBeVisible()
    await expect(page.locator('tbody tr')).toHaveCount(3)

    // Delete entry with null description (uses formatted amount as label)
    await page.getByRole('button', { name: 'Delete 471.20' }).click()
    await expect(dialog).toBeVisible()
    await expect(dialog).toContainText('471.20')
    await dialog.getByRole('button', { name: 'Delete' }).click()
    await expect(page.getByText('Entry "471.20" deleted successfully.')).toBeVisible()
    await expect(page.locator('tbody tr')).toHaveCount(2)

    // Bulk select and delete open-book entry
    await page.getByLabel('Select P90 5.7x28mm ammunition crates (5000 rounds)').check()
    await expect(page.getByText('1 entry selected')).toBeVisible()
    await page.getByRole('button', { name: 'Delete Selected' }).click()
    await expect(dialog).toBeVisible()
    await dialog.getByRole('button', { name: 'Delete' }).click()
    await expect(page.getByText('1 entry deleted successfully.')).toBeVisible()
    await expect(page.locator('tbody tr')).toHaveCount(1)
  })

  test('should export hydrated entries as CSV and JSON', async ({ page }) => {
    await setupEntriesApi(page)
    await page.goto('/entries')

    await expect(page.locator('tbody tr')).toHaveCount(3)

    // Export CSV
    await page.getByRole('button', { name: 'Download' }).click()
    const [csvDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'CSV' }).click()
    ])
    expect(csvDownload.suggestedFilename()).toMatch(/^entries-\d{4}-\d{2}-\d{2}\.csv$/)
    const csvChunks = []
    for await (const chunk of await csvDownload.createReadStream()) {
      csvChunks.push(chunk)
    }
    const csvContent = Buffer.concat(csvChunks).toString('utf8')
    expect(csvContent).toContain('Amount')
    expect(csvContent).toContain('Author')
    expect(csvContent).toContain('9600.42')
    expect(csvContent).toContain('-3128.02')
    expect(csvContent).toContain('Year 2026')
    expect(csvContent).toContain('Mission Supplies')
    expect(csvContent).toContain('Gate Room (Sub-Level 28)')
    expect(csvContent).toContain('Samantha Carter')
    expect(csvContent).not.toContain('[object Object]')

    // Export JSON
    await page.getByRole('button', { name: 'Download' }).click()
    const [jsonDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'JSON' }).click()
    ])
    expect(jsonDownload.suggestedFilename()).toMatch(/^entries-\d{4}-\d{2}-\d{2}\.json$/)
    const jsonChunks = []
    for await (const chunk of await jsonDownload.createReadStream()) {
      jsonChunks.push(chunk)
    }
    const parsed = JSON.parse(Buffer.concat(jsonChunks).toString('utf8'))
    expect(parsed).toHaveLength(3)
    expect(parsed[0]).toMatchObject({
      amount: 9600.42,
      book: 'Year 2026',
      category: 'Mission Supplies',
      location: 'Gate Room (Sub-Level 28)',
      createdBy: 'Samantha Carter'
    })
  })

  test('should validate form and create a new entry', async ({ page }) => {
    const apiMock = await setupEntriesApi(page)
    await setupRelatedApis(page)
    await page.goto('/entries')

    await page.getByRole('link', { name: 'Create Entry' }).click()
    await expect(page).toHaveURL(/\/entries\/new$/)
    await expect(page.getByRole('heading', { name: 'Create Entry', level: 3 })).toBeVisible()

    const amountInput = page.locator('input[name="amount"]')
    const bookSelect = page.locator('select[name="bookId"]')
    const categorySelect = page.locator('select[name="categoryId"]')
    const locationSelect = page.locator('select[name="locationId"]')
    const descInput = page.locator('textarea[name="description"]')

    // Wait for dropdown options to load
    await expect(bookSelect.locator('option', { hasText: 'Year 2026' })).toBeAttached()
    await expect(bookSelect.locator('option', { hasText: 'Year 2025' })).toHaveCount(0)

    // Submit empty form to trigger validation
    await page.getByRole('button', { name: 'Create Entry' }).click()
    await expect(page.getByText('Amount is required.')).toBeVisible()
    await expect(page.getByText('Book is required.')).toBeVisible()
    await expect(page.getByText('Category is required.')).toBeVisible()
    await expect(page.getByText('Location is required.')).toBeVisible()
    await expect(amountInput).toHaveAttribute('aria-invalid', 'true')

    // Invalid and zero amount checks
    await amountInput.fill('abc')
    await expect(
      page.getByText('Enter a valid numeric amount (e.g. 125.50 or -42.10).')
    ).toBeVisible()

    await amountInput.fill('0')
    await expect(page.getByText('Amount cannot be zero.')).toBeVisible()

    // Valid values
    await amountInput.fill('1250.75')
    await expect(page.getByText('Amount cannot be zero.')).not.toBeVisible()
    await expect(amountInput).toHaveAttribute('aria-invalid', 'false')

    await bookSelect.selectOption(FIXTURE_BOOKS.YEAR_2026.id)
    await categorySelect.selectOption(FIXTURE_CATEGORIES.ARTIFACT_RESEARCH.id)
    await expect(page.locator('.entry-form .category-icon-preview')).toBeVisible()

    await locationSelect.selectOption(FIXTURE_LOCATIONS.AREA_51.id)
    await expect(page.getByText(FIXTURE_LOCATIONS.AREA_51.address)).toBeVisible()

    await descInput.fill('Naquadah capacitor calibration kit')

    await page.getByRole('button', { name: 'Create Entry' }).click()
    await expect(page).toHaveURL(/\/entries$/)
    await expect(
      page.getByText('Entry "Naquadah capacitor calibration kit" created successfully.')
    ).toBeVisible()
    await expect(page.locator('tbody tr').first()).toContainText('1,250.75')
    await expect(page.locator('tbody tr').first()).toContainText('Naquadah capacitor calibration kit')

    const postReq = apiMock.getRequests().find((r) => r.method === 'POST')
    expect(postReq.body).toEqual({
      book_id: FIXTURE_BOOKS.YEAR_2026.id,
      category_id: FIXTURE_CATEGORIES.ARTIFACT_RESEARCH.id,
      location_id: FIXTURE_LOCATIONS.AREA_51.id,
      amount: 1250.75,
      description: 'Naquadah capacitor calibration kit'
    })
  })

  test('should edit an existing entry, save changes, and navigate to author profile from footer', async ({
    page
  }) => {
    const apiMock = await setupEntriesApi(page)
    await setupRelatedApis(page)
    await page.goto('/entries')

    await page
      .getByRole('link', { name: 'Edit P90 5.7x28mm ammunition crates (5000 rounds)' })
      .click()
    await expect(page).toHaveURL(new RegExp(`/entries/${INITIAL_ENTRIES[0].id}$`))
    await expect(page.getByRole('heading', { name: 'Edit Entry', level: 3 })).toBeVisible()

    const amountInput = page.locator('input[name="amount"]')
    const bookSelect = page.locator('select[name="bookId"]')
    const categorySelect = page.locator('select[name="categoryId"]')
    const locationSelect = page.locator('select[name="locationId"]')
    const descInput = page.locator('textarea[name="description"]')

    await expect(amountInput).toHaveValue('9600.42')
    await expect(bookSelect).toHaveValue(FIXTURE_BOOKS.YEAR_2026.id)
    await expect(categorySelect).toHaveValue(FIXTURE_CATEGORIES.MISSION_SUPPLIES.id)
    await expect(locationSelect).toHaveValue(FIXTURE_LOCATIONS.GATE_ROOM.id)
    await expect(descInput).toHaveValue('P90 5.7x28mm ammunition crates (5000 rounds)')

    await expect(page.locator('.card-footer')).toContainText('Year 2026')
    await expect(page.locator('.card-footer')).toContainText('Open')

    await amountInput.fill('8950.5')
    await categorySelect.selectOption(FIXTURE_CATEGORIES.ARTIFACT_RESEARCH.id)
    await locationSelect.selectOption(FIXTURE_LOCATIONS.BETA_SITE.id)
    await descInput.fill('Updated P90 ammunition restock')

    await page.getByRole('button', { name: 'Save Changes' }).click()
    await expect(page).toHaveURL(/\/entries$/)
    await expect(
      page.getByText('Entry "Updated P90 ammunition restock" updated successfully.')
    ).toBeVisible()
    await expect(page.locator('tbody tr').first()).toContainText('8,950.50')

    const putReq = apiMock.getRequests().find((r) => r.method === 'PUT')
    expect(putReq.pathname).toMatch(new RegExp(`/v1/entries/${INITIAL_ENTRIES[0].id}$`))
    expect(putReq.body).toEqual({
      book_id: FIXTURE_BOOKS.YEAR_2026.id,
      category_id: FIXTURE_CATEGORIES.ARTIFACT_RESEARCH.id,
      location_id: FIXTURE_LOCATIONS.BETA_SITE.id,
      amount: 8950.5,
      description: 'Updated P90 ammunition restock'
    })

    // Navigate back to edit view and click Author link in card footer
    await page.goto(`/entries/${INITIAL_ENTRIES[0].id}`)
    const authorLink = page.locator('.card-footer').getByRole('link', { name: 'Samantha Carter' })
    await expect(authorLink).toBeVisible()
    await authorLink.click()
    await expect(page).toHaveURL(new RegExp(`/users/${FIXTURE_USERS.SAMANTHA_CARTER.id}$`))
  })

  test('should delete an open-book entry from the edit page', async ({ page }) => {
    await setupEntriesApi(page)
    await setupRelatedApis(page)
    await page.goto(`/entries/${INITIAL_ENTRIES[0].id}`)

    await expect(page.locator('input[name="amount"]')).toHaveValue('9600.42')
    await page.getByRole('button', { name: 'Delete' }).click()

    const dialog = page.locator('dialog[open]')
    await expect(dialog).toBeVisible()
    await expect(dialog).toContainText('P90 5.7x28mm ammunition crates (5000 rounds)')
    await dialog.getByRole('button', { name: 'Delete' }).click()

    await expect(page).toHaveURL(/\/entries$/)
    await expect(
      page.getByText('Entry "P90 5.7x28mm ammunition crates (5000 rounds)" deleted successfully.')
    ).toBeVisible()
    await expect(page.locator('tbody tr')).toHaveCount(2)
  })

  test('should render closed-book entry edit view as read-only without Delete or Save', async ({
    page
  }) => {
    await setupEntriesApi(page)
    await setupRelatedApis(page)
    await page.goto(`/entries/${INITIAL_ENTRIES[1].id}`)

    await expect(
      page.getByText('This entry belongs to a closed book and cannot be edited or deleted.')
    ).toBeVisible()
    await expect(page.locator('input[name="amount"]')).toHaveValue('-3128.02')
    await expect(page.locator('input[name="amount"]')).toBeDisabled()
    await expect(page.locator('select[name="bookId"]')).toHaveValue(FIXTURE_BOOKS.YEAR_2025.id)
    await expect(page.locator('select[name="bookId"]')).toBeDisabled()
    await expect(page.locator('.card-footer')).toContainText('Closed')
    await expect(page.getByRole('button', { name: 'Delete' })).not.toBeVisible()
    await expect(page.getByRole('button', { name: 'Save Changes' })).not.toBeVisible()
    await expect(page.getByRole('button', { name: 'Back to Entries' })).toBeVisible()
  })
})
