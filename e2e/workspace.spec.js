import { test, expect } from '@playwright/test'
import { FIXTURE_USERS } from './fixtures/users.js'

const MOCK_JWT =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIwNWU3MjU3YS1iMjFjLTExZWUtOWE3YS01YWI3NWYwYzFjYWIiLCJleHAiOjQ3MzM1MTA0MDB9.signature'

const ACTIVE_FIXTURE_USERS = [
  FIXTURE_USERS.JACK_ONEIL,
  FIXTURE_USERS.SAMANTHA_CARTER,
  FIXTURE_USERS.TEALC,
  FIXTURE_USERS.DANIEL_JACKSON
]

const authenticatePage = async (page, user = FIXTURE_USERS.JACK_ONEIL) => {
  await page.addInitScript(
    ({ token, currentUser }) => {
      localStorage.setItem('binbogami_token', token)
      localStorage.setItem('binbogami_user', JSON.stringify(currentUser))
    },
    { token: MOCK_JWT, currentUser: user }
  )
}

const setupUsersApi = async (page, initialUsers = ACTIVE_FIXTURE_USERS) => {
  const users = initialUsers.map((item) => ({ ...item }))
  const usersById = Object.fromEntries(users.map((item) => [item.id, item]))
  const requests = []

  await page.route('**/v1/users**', async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    const method = request.method()
    const pathname = url.pathname

    requests.push({
      method,
      pathname,
      searchParams: Object.fromEntries(url.searchParams.entries())
    })

    if (/\/v1\/users\/?$/.test(pathname) && method === 'GET') {
      const search = (url.searchParams.get('search') || '').trim().toLowerCase()
      const sort = url.searchParams.get('sort')
      const order = url.searchParams.get('order') || 'asc'
      const pageNum = Number(url.searchParams.get('page') || 1)
      const limit = Number(url.searchParams.get('limit') || 25)

      let filtered = users.filter((u) => {
        if (!search) return true
        const fullName = `${u.name || ''} ${u.surname || ''}`.toLowerCase()
        return (
          fullName.includes(search) ||
          (u.email || '').toLowerCase().includes(search) ||
          (u.position || '').toLowerCase().includes(search)
        )
      })

      if (sort) {
        filtered = [...filtered].sort((a, b) => {
          const aVal = a[sort]
          const bVal = b[sort]
          if (typeof aVal === 'number' && typeof bVal === 'number') {
            return order === 'desc' ? bVal - aVal : aVal - bVal
          }
          const aStr = String(aVal || '').toLowerCase()
          const bStr = String(bVal || '').toLowerCase()
          return order === 'desc' ? bStr.localeCompare(aStr) : aStr.localeCompare(bStr)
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

    const idMatch = pathname.match(/\/v1\/users\/([^/]+)$/)
    if (idMatch && method === 'GET') {
      const matched = usersById[idMatch[1]]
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
      return
    }

    await route.continue()
  })

  return {
    getRequests: () => requests
  }
}

test.describe('Workspace Settings & Users List', () => {
  test.beforeEach(async ({ page }) => {
    await authenticatePage(page)
  })

  test('should navigate to workspace settings from profile dropdown with users as first sidebar item', async ({
    page
  }) => {
    await setupUsersApi(page)
    await page.route('**/v1/*/statistics', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          status: 'success',
          data: {
            total: 0,
            current_month: 0,
            previous_month: 0,
            change: 0,
            change_percentage: 0
          }
        })
      })
    })
    await page.goto('/dashboard')

    await page.getByRole('link', { name: 'Open user menu' }).click()
    const workspaceLink = page.getByRole('link', { name: 'Workspace', exact: true })
    await expect(workspaceLink).toBeVisible()
    await workspaceLink.click()

    await expect(page).toHaveURL(/\/workspace\/users$/)
    await expect(page.getByRole('heading', { name: 'Workspace Settings', level: 1 })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Users', level: 2 })).toBeVisible()

    const sidebarNav = page.getByRole('navigation', { name: 'Workspace settings' })
    await expect(sidebarNav).toBeVisible()

    const firstSidebarLink = sidebarNav.getByRole('link').first()
    await expect(firstSidebarLink).toHaveText('Users')
    await expect(firstSidebarLink).toHaveAttribute('aria-current', 'page')
  })

  test('should redirect /workspace directly to /workspace/users', async ({ page }) => {
    await setupUsersApi(page)
    await page.goto('/workspace')

    await expect(page).toHaveURL(/\/workspace\/users$/)
    await expect(page.getByRole('heading', { name: 'Users', level: 2 })).toBeVisible()
  })

  test('should list users, search, sort, and handle empty search state', async ({ page }) => {
    const apiMock = await setupUsersApi(page)
    await page.goto('/workspace/users')

    await expect(page.getByRole('heading', { name: 'Users', level: 2 })).toBeVisible()
    await expect(page.getByText('4 users')).toBeVisible()

    const rows = page.locator('tbody tr')
    await expect(rows).toHaveCount(4)

    await expect(rows.nth(0)).toContainText("Jack O'Neil")
    await expect(rows.nth(0)).toContainText('jack.oneil@sgc.example.com')
    await expect(rows.nth(0)).toContainText('Colonel')
    await expect(rows.nth(0)).toContainText('Owner')
    await expect(rows.nth(0)).toContainText('Active')

    await expect(rows.nth(1)).toContainText('Samantha Carter')
    await expect(rows.nth(1)).toContainText('Admin')

    await expect(rows.nth(3)).toContainText('Daniel Jackson')
    await expect(rows.nth(3)).toContainText('Member')
    await expect(rows.nth(3)).toContainText('Pending')

    // Sort by Name ascending, then descending
    const nameSortBtn = page.getByRole('button', { name: 'Name' })
    await nameSortBtn.click()
    await expect(rows.first()).toContainText('Daniel Jackson')

    await nameSortBtn.click()
    await expect(rows.first()).toContainText("Teal'c Chulak")

    // Sort by Role ascending
    const roleSortBtn = page.getByRole('button', { name: 'Role' })
    await roleSortBtn.click()
    const roleSortReq = apiMock.getRequests().at(-1)
    expect(roleSortReq.searchParams.sort).toBe('role')
    expect(roleSortReq.searchParams.order).toBe('asc')

    // Search by position
    const searchInput = page.getByPlaceholder('Search...')
    await searchInput.fill('Major')
    await expect(rows).toHaveCount(1)
    await expect(rows.first()).toContainText('Samantha Carter')

    // Empty search state and clear search
    await searchInput.fill('anubis@goauld.example.com')
    await expect(page.getByText('No users match "anubis@goauld.example.com".')).toBeVisible()
    await page.getByRole('button', { name: 'Clear search' }).click()
    await expect(rows).toHaveCount(4)
  })

  test('should navigate to user profile when clicking a user name', async ({ page }) => {
    await setupUsersApi(page)
    await page.goto('/workspace/users')

    await page.getByRole('link', { name: 'Samantha Carter' }).click()
    await expect(page).toHaveURL(new RegExp(`/users/${FIXTURE_USERS.SAMANTHA_CARTER.id}$`))
    await expect(page.getByRole('heading', { name: 'Samantha Carter', level: 1 })).toBeVisible()
    await expect(page.locator('.datagrid')).toContainText('samantha.carter@sgc.example.com')
  })

  test('should export workspace users as CSV and JSON', async ({ page }) => {
    await setupUsersApi(page)
    await page.goto('/workspace/users')

    await expect(page.locator('tbody tr')).toHaveCount(4)

    await page.getByRole('button', { name: 'Download' }).click()
    const [csvDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'CSV' }).click()
    ])
    expect(csvDownload.suggestedFilename()).toMatch(/^users-\d{4}-\d{2}-\d{2}\.csv$/)
    const csvStream = await csvDownload.createReadStream()
    const csvChunks = []
    for await (const chunk of csvStream) {
      csvChunks.push(chunk)
    }
    const csvContent = Buffer.concat(csvChunks).toString('utf8')
    expect(csvContent).toContain('Role')
    expect(csvContent).toContain('Status')
    expect(csvContent).toContain('Owner')
    expect(csvContent).toContain('Pending')

    await page.getByRole('button', { name: 'Download' }).click()
    const [jsonDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'JSON' }).click()
    ])
    expect(jsonDownload.suggestedFilename()).toMatch(/^users-\d{4}-\d{2}-\d{2}\.json$/)
  })

  test('should display error alert when loading users fails', async ({ page }) => {
    await page.route('**/v1/users**', async (route) => {
      await route.fulfill({
        status: 403,
        contentType: 'application/json',
        body: JSON.stringify({ message: 'Forbidden to list workspace users.' })
      })
    })

    await page.goto('/workspace/users')

    const alert = page.locator('.alert-danger')
    await expect(alert).toBeVisible()
    await expect(alert).toContainText('Forbidden to list workspace users.')
  })
})

test.describe('Workspace Role Access Control', () => {
  const mockDashboardStats = async (page) => {
    await page.route('**/v1/*/statistics', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          status: 'success',
          data: {
            total: 0,
            current_month: 0,
            previous_month: 0,
            change: 0,
            change_percentage: 0
          }
        })
      })
    })
  }

  test('should allow Admin role users (Samantha Carter) to see and access Workspace Settings', async ({
    page
  }) => {
    await authenticatePage(page, FIXTURE_USERS.SAMANTHA_CARTER)
    await mockDashboardStats(page)
    await setupUsersApi(page)

    await page.goto('/dashboard')
    await page.getByRole('link', { name: 'Open user menu' }).click()
    const workspaceLink = page.getByRole('link', { name: 'Workspace', exact: true })
    await expect(workspaceLink).toBeVisible()
    await workspaceLink.click()

    await expect(page).toHaveURL(/\/workspace\/users$/)
    await expect(page.getByRole('heading', { name: 'Workspace Settings', level: 1 })).toBeVisible()
  })

  test('should hide Workspace links and block /workspace routes for non-admin users (Teal\'c)', async ({
    page
  }) => {
    await authenticatePage(page, FIXTURE_USERS.TEALC)
    await mockDashboardStats(page)
    await setupUsersApi(page)

    await page.goto('/dashboard')
    await page.getByRole('link', { name: 'Open user menu' }).click()
    await expect(page.getByRole('link', { name: 'Profile', exact: true })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Settings', exact: true })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Workspace', exact: true })).toHaveCount(0)

    // Account settings shortcuts also hide Workspace
    await page.goto('/users/settings')
    await expect(page.getByRole('link', { name: 'Workspace', exact: true })).toHaveCount(0)

    // Other user's profile hides Workspace Users button
    await page.goto(`/users/${FIXTURE_USERS.SAMANTHA_CARTER.id}`)
    await expect(page.getByRole('heading', { name: 'Samantha Carter', level: 1 })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Workspace Users' })).toHaveCount(0)

    // Direct navigation to /workspace and /workspace/users redirects to /dashboard
    await page.goto('/workspace')
    await expect(page).toHaveURL(/\/dashboard$/)

    await page.goto('/workspace/users')
    await expect(page).toHaveURL(/\/dashboard$/)
  })
})
