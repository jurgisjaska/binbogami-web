import { test, expect } from '@playwright/test'
import { FIXTURE_USERS } from './fixtures/users.js'

const MOCK_JWT =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIwNWU3MjU3YS1iMjFjLTExZWUtOWE3YS01YWI3NWYwYzFjYWIiLCJleHAiOjQ3MzM1MTA0MDB9.signature'

const INITIAL_LOCATIONS = [
  {
    id: 'e0000000-0000-4000-8000-000000000001',
    name: 'Cheyenne Mountain Complex',
    description: 'SGC Headquarters Base',
    address: '1 Norad Rd, Colorado Springs, CO 80906, USA',
    created_by: FIXTURE_USERS.JACK_ONEIL,
    created_at: '2024-01-10T10:00:00Z',
    updated_at: '2024-02-01T12:00:00Z'
  },
  {
    id: 'e0000000-0000-4000-8000-000000000003',
    name: 'Alpha Site',
    description: 'Primary off-world emergency evacuation site',
    address: null,
    created_by: FIXTURE_USERS.SAMANTHA_CARTER,
    created_at: '2024-01-12T09:30:00Z',
    updated_at: null
  },
  {
    id: 'e0000000-0000-4000-8000-000000000006',
    name: 'Area 51 Groom Lake Facility',
    description: 'Top secret alien technology study lab',
    address: 'Groom Lake Rd, Rachel, NV 89001, USA',
    created_by: FIXTURE_USERS.TEALC,
    created_at: '2024-01-20T08:00:00Z',
    updated_at: '2024-04-05T11:30:00Z'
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

const setupLocationsApi = async (page, initialItems = INITIAL_LOCATIONS) => {
  let store = initialItems.map((item) => ({ ...item }))
  const requests = []

  await page.route('**/v1/locations**', async (route) => {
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

    // Collection routes: /v1/locations
    if (/\/v1\/locations\/?$/.test(pathname)) {
      if (method === 'GET') {
        const search = (url.searchParams.get('search') || '').trim().toLowerCase()
        const sort = url.searchParams.get('sort')
        const order = url.searchParams.get('order') || 'asc'
        const pageNum = Number(url.searchParams.get('page') || 1)
        const limit = Number(url.searchParams.get('limit') || 25)

        let filtered = store.filter((loc) => {
          if (!search) return true
          return loc.name.toLowerCase().includes(search)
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
          id: `e0000000-0000-4000-8000-${String(Date.now()).slice(-12)}`,
          name: payload.name,
          address: payload.address ?? null,
          description: payload.description ?? null,
          created_by: FIXTURE_USERS.JACK_ONEIL,
          created_at: '2026-02-01T12:00:00Z',
          updated_at: null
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

    // Item routes: /v1/locations/:id
    const idMatch = pathname.match(/\/v1\/locations\/([^/]+)$/)
    if (idMatch) {
      const id = idMatch[1]
      const index = store.findIndex((item) => item.id === id)

      if (method === 'GET') {
        if (index === -1) {
          await route.fulfill({
            status: 404,
            contentType: 'application/json',
            body: JSON.stringify({ message: 'location not found' })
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
            body: JSON.stringify({ message: 'location not found' })
          })
          return
        }
        const payload = JSON.parse(request.postData())
        store[index] = {
          ...store[index],
          name: payload.name,
          address: payload.address ?? null,
          description: payload.description ?? null,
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
            body: JSON.stringify({ message: 'location not found' })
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

test.describe('Locations List & CRUD Flows', () => {
  test.beforeEach(async ({ page }) => {
    await authenticatePage(page)
  })

  test('should list locations, search, sort, and handle empty search state', async ({ page }) => {
    await setupLocationsApi(page)
    await page.goto('/locations')

    await expect(page.getByRole('heading', { name: 'Locations', level: 3 })).toBeVisible()
    await expect(page.getByText('3 locations')).toBeVisible()

    // Verify table fits inside container without horizontal overflow at desktop viewport
    const overflow = await page.locator('.table-responsive').evaluate((el) => ({
      scrollWidth: el.scrollWidth,
      clientWidth: el.clientWidth
    }))
    expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.clientWidth)
    await expect(
      page.locator('tbody a.fw-medium', { hasText: 'Cheyenne Mountain Complex' })
    ).toBeVisible()
    await expect(page.locator('tbody a.fw-medium', { hasText: 'Alpha Site' })).toBeVisible()
    await expect(
      page.locator('tbody a.fw-medium', { hasText: 'Area 51 Groom Lake Facility' })
    ).toBeVisible()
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
    await expect(page.locator('tbody tr').first()).toContainText('Alpha Site')

    await nameSortBtn.click()
    await expect(page.locator('tbody tr').first()).toContainText('Cheyenne Mountain Complex')

    // Search for a specific location
    const searchInput = page.getByPlaceholder('Search...')
    await searchInput.fill('Alpha')
    await expect(page.locator('tbody tr')).toHaveCount(1)
    await expect(page.locator('tbody a.fw-medium', { hasText: 'Alpha Site' })).toBeVisible()

    // Search with no results and clear search
    await searchInput.fill('P3X-999-nonexistent')
    await expect(page.getByText('No locations match "P3X-999-nonexistent".')).toBeVisible()
    await page.getByRole('button', { name: 'Clear search' }).click()
    await expect(page.locator('tbody tr')).toHaveCount(3)
  })

  test('should validate form and create a new location', async ({ page }) => {
    const apiMock = await setupLocationsApi(page)
    await page.goto('/locations')

    await page.getByRole('link', { name: 'Create Location' }).click()
    await expect(page).toHaveURL(/\/locations\/new$/)
    await expect(page.getByRole('heading', { name: 'Create Location', level: 3 })).toBeVisible()

    const nameInput = page.locator('input[name="name"]')
    const addressInput = page.locator('textarea[name="address"]')
    const descInput = page.locator('textarea[name="description"]')

    // Submit empty form to trigger required validation
    await page.getByRole('button', { name: 'Create Location' }).click()
    await expect(page.getByText('Location name is required.')).toBeVisible()
    await expect(nameInput).toHaveAttribute('aria-invalid', 'true')

    // Enter a name shorter than 3 characters
    await nameInput.fill('SG')
    await expect(page.getByText('Location name must be at least 3 characters.')).toBeVisible()

    // Fill valid name, address, and description
    await nameInput.fill('Atlantis Control Tower')
    await expect(page.getByText('Location name must be at least 3 characters.')).not.toBeVisible()
    await expect(nameInput).toHaveAttribute('aria-invalid', 'false')
    await addressInput.fill('Lantean Ocean, Pegasus Galaxy')
    await descInput.fill('Central spire operations deck')

    // Submit valid form
    await page.getByRole('button', { name: 'Create Location' }).click()
    await expect(page).toHaveURL(/\/locations$/)
    await expect(
      page.getByText('Location "Atlantis Control Tower" created successfully.')
    ).toBeVisible()
    await expect(
      page.locator('tbody a.fw-medium', { hasText: 'Atlantis Control Tower' })
    ).toBeVisible()

    const postReq = apiMock.getRequests().find((r) => r.method === 'POST')
    expect(postReq.body).toEqual({
      name: 'Atlantis Control Tower',
      address: 'Lantean Ocean, Pegasus Galaxy',
      description: 'Central spire operations deck'
    })
  })

  test('should edit an existing location and save changes', async ({ page }) => {
    const apiMock = await setupLocationsApi(page)
    await page.goto('/locations')

    await page.getByRole('link', { name: 'Edit Cheyenne Mountain Complex' }).click()
    await expect(page).toHaveURL(/\/locations\/e0000000-0000-4000-8000-000000000001$/)

    const nameInput = page.locator('input[name="name"]')
    const addressInput = page.locator('textarea[name="address"]')
    const descInput = page.locator('textarea[name="description"]')

    await expect(nameInput).toHaveValue('Cheyenne Mountain Complex')
    await expect(addressInput).toHaveValue('1 Norad Rd, Colorado Springs, CO 80906, USA')
    await expect(descInput).toHaveValue('SGC Headquarters Base')

    await nameInput.fill('Stargate Command')
    await addressInput.fill('Sub-Level 28, Cheyenne Mountain, CO 80906, USA')
    await descInput.fill('Primary Earth Stargate operations complex')

    await page.getByRole('button', { name: 'Save Changes' }).click()

    await expect(page).toHaveURL(/\/locations$/)
    await expect(page.getByText('Location "Stargate Command" updated successfully.')).toBeVisible()
    await expect(page.locator('tbody a.fw-medium', { hasText: 'Stargate Command' })).toBeVisible()

    const putReq = apiMock.getRequests().find((r) => r.method === 'PUT')
    expect(putReq.pathname).toMatch(/\/v1\/locations\/e0000000-0000-4000-8000-000000000001$/)
    expect(putReq.body).toEqual({
      name: 'Stargate Command',
      address: 'Sub-Level 28, Cheyenne Mountain, CO 80906, USA',
      description: 'Primary Earth Stargate operations complex'
    })
  })

  test('should confirm before deleting a single location from the list', async ({ page }) => {
    await setupLocationsApi(page)
    await page.goto('/locations')

    // Open confirm dialog and cancel
    await page.getByRole('button', { name: 'Delete Area 51 Groom Lake Facility' }).click()
    const dialog = page.locator('dialog[open]')
    await expect(dialog).toBeVisible()
    await expect(dialog).toContainText('Area 51 Groom Lake Facility')
    await dialog.getByRole('button', { name: 'Cancel' }).click()
    await expect(dialog).not.toBeVisible()
    await expect(
      page.locator('tbody a.fw-medium', { hasText: 'Area 51 Groom Lake Facility' })
    ).toBeVisible()

    // Open confirm dialog and confirm deletion
    await page.getByRole('button', { name: 'Delete Area 51 Groom Lake Facility' }).click()
    await expect(dialog).toBeVisible()
    await dialog.getByRole('button', { name: 'Delete' }).click()

    await expect(dialog).not.toBeVisible()
    await expect(
      page.getByText('Location "Area 51 Groom Lake Facility" deleted successfully.')
    ).toBeVisible()
    await expect(
      page.locator('tbody a.fw-medium', { hasText: 'Area 51 Groom Lake Facility' })
    ).not.toBeVisible()
    await expect(page.locator('tbody tr')).toHaveCount(2)
  })

  test('should support bulk selection and bulk deletion', async ({ page }) => {
    await setupLocationsApi(page)
    await page.goto('/locations')

    await page.getByLabel('Select Cheyenne Mountain Complex').check()
    await page.getByLabel('Select Alpha Site').check()

    await expect(page.getByText('2 locations selected')).toBeVisible()
    await page.getByRole('button', { name: 'Delete Selected' }).click()

    const dialog = page.locator('dialog[open]')
    await expect(dialog).toBeVisible()
    await expect(dialog).toContainText('2 selected locations')
    await dialog.getByRole('button', { name: 'Delete' }).click()

    await expect(page.getByText('2 locations deleted successfully.')).toBeVisible()
    await expect(page.locator('tbody tr')).toHaveCount(1)
    await expect(
      page.locator('tbody a.fw-medium', { hasText: 'Area 51 Groom Lake Facility' })
    ).toBeVisible()
  })

  test('should delete a location from the edit page', async ({ page }) => {
    await setupLocationsApi(page)
    await page.goto('/locations/e0000000-0000-4000-8000-000000000003')

    await expect(page.locator('input[name="name"]')).toHaveValue('Alpha Site')
    await page.getByRole('button', { name: 'Delete' }).click()

    const dialog = page.locator('dialog[open]')
    await expect(dialog).toBeVisible()
    await dialog.getByRole('button', { name: 'Delete' }).click()

    await expect(page).toHaveURL(/\/locations$/)
    await expect(page.getByText('Location "Alpha Site" deleted successfully.')).toBeVisible()
    await expect(page.locator('tbody a.fw-medium', { hasText: 'Alpha Site' })).not.toBeVisible()
  })

  test('should export locations as CSV and JSON', async ({ page }) => {
    await setupLocationsApi(page)
    await page.goto('/locations')

    await expect(page.locator('tbody tr')).toHaveCount(3)

    // Export CSV
    await page.getByRole('button', { name: 'Download' }).click()
    const [csvDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'CSV' }).click()
    ])
    expect(csvDownload.suggestedFilename()).toMatch(/^locations-\d{4}-\d{2}-\d{2}\.csv$/)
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
    expect(jsonDownload.suggestedFilename()).toMatch(/^locations-\d{4}-\d{2}-\d{2}\.json$/)
  })

  test('should navigate to author user profile from location list and edit views', async ({
    page
  }) => {
    await setupLocationsApi(page)
    await setupUsersApi(page)
    await page.goto('/locations')

    // Click author link in the locations table
    await page.getByRole('link', { name: 'Samantha Carter' }).click()
    await expect(page).toHaveURL(new RegExp(`/users/${FIXTURE_USERS.SAMANTHA_CARTER.id}$`))
    await expect(page.getByRole('heading', { name: 'Samantha Carter', level: 3 })).toBeVisible()
    await expect(page.locator('input[value="samantha.carter@sgc.example.com"]')).toBeVisible()
    await expect(page.locator('input[value="Major"]')).toBeVisible()

    // Navigate to location edit page and click author link in card footer
    await page.goto('/locations/e0000000-0000-4000-8000-000000000001')
    const authorLink = page.locator('.card-footer').getByRole('link', { name: "Jack O'Neil" })
    await expect(authorLink).toBeVisible()
    await authorLink.click()

    await expect(page).toHaveURL(new RegExp(`/users/${FIXTURE_USERS.JACK_ONEIL.id}$`))
    await expect(page.getByRole('heading', { name: "Jack O'Neil", level: 3 })).toBeVisible()
    await expect(page.locator('input[value="jack.oneil@sgc.example.com"]')).toBeVisible()
  })
})
