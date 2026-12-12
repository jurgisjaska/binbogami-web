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

const FUTURE_EXPIRY = '2099-01-16T10:30:00Z'
const PAST_EXPIRY = '2024-01-16T10:30:00Z'

const FIXTURE_INVITATIONS = [
  {
    id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
    email: 'walter.harriman@sgc.example.com',
    role: 1,
    created_by: FIXTURE_USERS.JACK_ONEIL.id,
    user_id: null,
    created_at: '2026-12-10T09:00:00Z',
    opened_at: '2026-12-10T09:15:00Z',
    deleted_at: null,
    expired_at: FUTURE_EXPIRY
  },
  {
    id: 'b1eebc99-9c0b-4ef8-bb6d-6bb9bd380a12',
    email: 'george.hammond@sgc.example.com',
    role: 5,
    created_by: FIXTURE_USERS.JACK_ONEIL.id,
    user_id: null,
    created_at: '2026-12-09T11:30:00Z',
    opened_at: null,
    deleted_at: null,
    expired_at: FUTURE_EXPIRY
  },
  {
    id: 'c2eebc99-9c0b-4ef8-bb6d-6bb9bd380a13',
    email: FIXTURE_USERS.SAMANTHA_CARTER.email,
    role: 4,
    created_by: FIXTURE_USERS.JACK_ONEIL.id,
    user_id: FIXTURE_USERS.SAMANTHA_CARTER.id,
    created_at: '2026-12-01T08:00:00Z',
    opened_at: '2026-12-01T08:05:00Z',
    deleted_at: null,
    expired_at: FUTURE_EXPIRY
  },
  {
    id: 'd3eebc99-9c0b-4ef8-bb6d-6bb9bd380a14',
    email: 'janet.fraiser@sgc.example.com',
    role: 2,
    created_by: FIXTURE_USERS.SAMANTHA_CARTER.id,
    user_id: null,
    created_at: '2024-01-15T10:30:00Z',
    opened_at: null,
    deleted_at: null,
    expired_at: PAST_EXPIRY
  },
  {
    id: 'e4eebc99-9c0b-4ef8-bb6d-6bb9bd380a15',
    email: 'rodney.mckay@sgc.example.com',
    role: 3,
    created_by: FIXTURE_USERS.JACK_ONEIL.id,
    user_id: null,
    created_at: '2026-12-05T14:00:00Z',
    opened_at: null,
    deleted_at: '2026-12-05T16:00:00Z',
    expired_at: FUTURE_EXPIRY
  }
]

const getMockInvitationStatus = (inv) => {
  if (inv.user_id) return 'accepted'
  if (inv.deleted_at) return 'revoked'
  if (inv.expired_at && new Date(inv.expired_at).getTime() <= Date.now()) return 'expired'
  return 'pending'
}

const setupUsersApi = async (
  page,
  { initialUsers = ACTIVE_FIXTURE_USERS, initialInvitations = FIXTURE_INVITATIONS } = {}
) => {
  const users = initialUsers.map((item) => ({ ...item }))
  const usersById = Object.fromEntries(users.map((item) => [item.id, item]))
  const invitations = initialInvitations.map((item) => ({ ...item }))
  const requests = []
  let createdCounter = 0

  await page.route('**/v1/users**', async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    const method = request.method()
    const pathname = url.pathname
    const body =
      ['POST', 'PUT', 'PATCH'].includes(method) && request.postData()
        ? JSON.parse(request.postData())
        : null

    requests.push({
      method,
      pathname,
      searchParams: Object.fromEntries(url.searchParams.entries()),
      body
    })

    // /v1/users/invitations
    if (/\/v1\/users\/invitations\/?$/.test(pathname)) {
      if (method === 'GET') {
        const search = (url.searchParams.get('search') || '').trim().toLowerCase()
        const status = (url.searchParams.get('status') || 'any').toLowerCase()
        const sort = url.searchParams.get('sort') || 'created_at'
        const order = url.searchParams.get('order') || (url.searchParams.get('sort') ? 'asc' : 'desc')
        const pageNum = Number(url.searchParams.get('page') || 1)
        const limit = Number(url.searchParams.get('limit') || 25)

        let filtered = invitations.filter((inv) => {
          if (status !== 'any' && getMockInvitationStatus(inv) !== status) return false
          if (search && !(inv.email || '').toLowerCase().includes(search)) return false
          return true
        })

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

        const total = filtered.length
        const pages = Math.max(1, Math.ceil(total / limit))
        const start = (pageNum - 1) * limit
        const paginated = filtered.slice(start, start + limit)

        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            status: 'success',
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
        const email = String(body?.email || '').trim().toLowerCase()
        const existingUser = users.some((u) => u.email.toLowerCase() === email)
        const activeInvite = invitations.some(
          (inv) => inv.email.toLowerCase() === email && getMockInvitationStatus(inv) === 'pending'
        )
        if (existingUser) {
          await route.fulfill({
            status: 422,
            contentType: 'application/json',
            body: JSON.stringify({
              status: 'error',
              message: 'email address is already registered'
            })
          })
          return
        }
        if (activeInvite) {
          await route.fulfill({
            status: 422,
            contentType: 'application/json',
            body: JSON.stringify({
              status: 'error',
              message: 'an active invitation already exists for this email'
            })
          })
          return
        }

        createdCounter += 1
        const created = {
          id: `f${createdCounter}eebc99-9c0b-4ef8-bb6d-6bb9bd380a99`,
          email,
          role: body?.role ?? 1,
          created_by: FIXTURE_USERS.JACK_ONEIL.id,
          user_id: null,
          created_at: '2026-12-12T16:30:00Z',
          opened_at: null,
          deleted_at: null,
          expired_at: FUTURE_EXPIRY
        }
        invitations.unshift(created)

        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            status: 'success',
            data: created,
            metadata: {}
          })
        })
        return
      }
    }

    // /v1/users/invitations/:id
    const inviteIdMatch = pathname.match(/\/v1\/users\/invitations\/([^/]+)$/)
    if (inviteIdMatch && method === 'DELETE') {
      const target = invitations.find((inv) => inv.id === inviteIdMatch[1])
      if (!target || getMockInvitationStatus(target) !== 'pending') {
        await route.fulfill({
          status: 404,
          contentType: 'application/json',
          body: JSON.stringify({ status: 'error', message: 'active invitation not found' })
        })
        return
      }

      target.deleted_at = '2026-12-12T16:35:00Z'
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          status: 'success',
          data: target,
          metadata: {}
        })
      })
      return
    }

    // /v1/users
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
          status: 'success',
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

    if (/\/v1\/users\/?$/.test(pathname) && method === 'POST') {
      const email = String(body?.email || '').trim().toLowerCase()
      if (users.some((u) => u.email.toLowerCase() === email)) {
        await route.fulfill({
          status: 422,
          contentType: 'application/json',
          body: JSON.stringify({
            status: 'error',
            message: 'email address already in use'
          })
        })
        return
      }

      createdCounter += 1
      const created = {
        id: `9${createdCounter}e7257a-b21c-11ee-9a7a-5ab75f0c1cab`,
        email,
        name: body?.name || '',
        surname: body?.surname || '',
        position: body?.position ?? null,
        picture: null,
        role: body?.role ?? 1,
        created_at: '2026-12-12T16:30:00Z',
        updated_at: null,
        confirmed_at: '2026-12-12T16:30:00Z',
        deleted_at: null
      }
      users.unshift(created)
      usersById[created.id] = created

      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          status: 'success',
          data: created,
          metadata: {}
        })
      })
      return
    }

    const idMatch = pathname.match(/\/v1\/users\/([^/]+)$/)
    if (idMatch && method === 'GET') {
      const matched = usersById[idMatch[1]]
      if (!matched || matched.deleted_at) {
        await route.fulfill({
          status: 404,
          contentType: 'application/json',
          body: JSON.stringify({ status: 'error', message: 'user not found' })
        })
        return
      }

      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ status: 'success', data: matched, metadata: {} })
      })
      return
    }

    if (idMatch && method === 'DELETE') {
      const index = users.findIndex((u) => u.id === idMatch[1])
      if (index === -1) {
        await route.fulfill({
          status: 404,
          contentType: 'application/json',
          body: JSON.stringify({ status: 'error', message: 'user not found' })
        })
        return
      }

      const [deleted] = users.splice(index, 1)
      deleted.deleted_at = '2026-12-12T16:55:00Z'
      usersById[deleted.id] = deleted

      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ status: 'success', data: deleted, metadata: {} })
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

    const overflowMetrics = await page.evaluate(() => {
      const tableWrapper = document.querySelector('.workspace-users-table')
      return {
        pageOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        tableOverflow: tableWrapper ? tableWrapper.scrollWidth - tableWrapper.clientWidth : 0
      }
    })
    expect(overflowMetrics.pageOverflow).toBeLessThanOrEqual(0)
    expect(overflowMetrics.tableOverflow).toBeLessThanOrEqual(0)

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

    // Direct navigation to /workspace, /workspace/users, and /workspace/invitations redirects to /dashboard
    await page.goto('/workspace')
    await expect(page).toHaveURL(/\/dashboard$/)

    await page.goto('/workspace/users')
    await expect(page).toHaveURL(/\/dashboard$/)

    await page.goto('/workspace/invitations')
    await expect(page).toHaveURL(/\/dashboard$/)
  })
})

test.describe('Workspace User Creation', () => {
  test('should allow Owner (Jack O\'Neil) to create a new user with any role and reload list', async ({
    page
  }) => {
    await authenticatePage(page, FIXTURE_USERS.JACK_ONEIL)
    const apiMock = await setupUsersApi(page)
    await page.goto('/workspace/users')

    await page.getByRole('button', { name: 'Add User' }).click()

    const dialog = page.locator('dialog.workspace-user-dialog[open]')
    await expect(dialog).toBeVisible()
    await expect(dialog.getByRole('heading', { name: 'Add User', level: 1 })).toBeVisible()

    // Owner sees all 6 workspace roles
    const roleOptions = await dialog.getByLabel('Role').locator('option').allTextContents()
    expect(roleOptions).toEqual(['Member', 'Read-only', 'Billing', 'Admin', 'Manager', 'Owner'])

    // Client-side validation blocks empty submission
    await dialog.getByRole('button', { name: 'Create User' }).click()
    await expect(dialog.getByText('Email is required.', { exact: true })).toBeVisible()
    await expect(dialog.getByText('Name is required.', { exact: true })).toBeVisible()
    await expect(dialog.getByText('Surname is required.', { exact: true })).toBeVisible()

    // Duplicate email returns 422 and keeps dialog open with error banner
    await dialog.getByLabel('Email').fill(FIXTURE_USERS.SAMANTHA_CARTER.email)
    await dialog.getByLabel('Name', { exact: true }).fill('George')
    await dialog.getByLabel('Surname', { exact: true }).fill('Hammond')
    await dialog.getByLabel('Position').fill('Major General')
    await dialog.getByLabel('Role').selectOption('5')
    await dialog.getByRole('button', { name: 'Create User' }).click()

    await expect(dialog.locator('.alert-danger')).toContainText('email address already in use')
    await expect(dialog).toBeVisible()

    // Fix email and submit successfully
    await dialog.getByLabel('Email').fill('George.Hammond@sgc.example.com')
    await dialog.getByRole('button', { name: 'Create User' }).click()

    await expect(dialog).toBeHidden()

    const createReq = apiMock
      .getRequests()
      .filter((req) => req.method === 'POST' && /\/v1\/users\/?$/.test(req.pathname))
      .at(-1)
    expect(createReq.body).toEqual({
      email: 'george.hammond@sgc.example.com',
      name: 'George',
      surname: 'Hammond',
      position: 'Major General',
      role: 5
    })

    const successBanner = page.locator('.alert-success')
    await expect(successBanner).toBeVisible()
    await expect(successBanner).toContainText('George Hammond')
    await expect(successBanner).toContainText('george.hammond@sgc.example.com')

    const rows = page.locator('tbody tr')
    await expect(rows).toHaveCount(5)
    await expect(rows.first()).toContainText('George Hammond')
    await expect(rows.first()).toContainText('Major General')
    await expect(rows.first()).toContainText('Manager')
    await expect(rows.first()).toContainText('Active')
  })

  test('should restrict assignable roles for Admin (Samantha Carter) to roles below Admin', async ({
    page
  }) => {
    await authenticatePage(page, FIXTURE_USERS.SAMANTHA_CARTER)
    await setupUsersApi(page)
    await page.goto('/workspace/users')

    await page.getByRole('button', { name: 'Add User' }).click()

    const dialog = page.locator('dialog.workspace-user-dialog[open]')
    await expect(dialog).toBeVisible()

    const roleOptions = await dialog.getByLabel('Role').locator('option').allTextContents()
    expect(roleOptions).toEqual(['Member', 'Read-only', 'Billing'])
    await expect(
      dialog.getByText('You can assign roles below your own role level.')
    ).toBeVisible()
  })
})

test.describe('Workspace Invitations Management', () => {
  test('should navigate to invitations via sidebar, list, filter by status, search, sort, and export', async ({
    page
  }) => {
    await authenticatePage(page, FIXTURE_USERS.JACK_ONEIL)
    const apiMock = await setupUsersApi(page)
    await page.goto('/workspace/users')

    const sidebarNav = page.getByRole('navigation', { name: 'Workspace settings' })
    const invitationsLink = sidebarNav.getByRole('link', { name: 'Invitations' })
    await expect(invitationsLink).toBeVisible()
    await invitationsLink.click()

    await expect(page).toHaveURL(/\/workspace\/invitations$/)
    await expect(invitationsLink).toHaveAttribute('aria-current', 'page')
    await expect(page.getByRole('heading', { name: 'Invitations', level: 2 })).toBeVisible()
    await expect(page.getByText('5 invitations')).toBeVisible()

    const rows = page.locator('tbody tr')
    await expect(rows).toHaveCount(5)
    await expect(rows.nth(0)).toContainText('walter.harriman@sgc.example.com')
    await expect(rows.nth(0)).toContainText('Pending')

    // Ensure invitations table and page fit without horizontal overflow on desktop
    const overflowMetrics = await page.evaluate(() => {
      const tableWrapper = document.querySelector('.workspace-invitations-table')
      const tablist = document.querySelector('.invitations-tablist')
      return {
        pageOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        tableOverflow: tableWrapper ? tableWrapper.scrollWidth - tableWrapper.clientWidth : 0,
        tabsOverflow: tablist ? tablist.scrollWidth - tablist.clientWidth : 0
      }
    })
    expect(overflowMetrics.pageOverflow).toBeLessThanOrEqual(0)
    expect(overflowMetrics.tableOverflow).toBeLessThanOrEqual(0)
    expect(overflowMetrics.tabsOverflow).toBeLessThanOrEqual(0)

    // Filter by Pending tab
    const statusTablist = page.getByRole('tablist', { name: 'Filter invitations by status' })
    const allTab = statusTablist.getByRole('tab', { name: 'All' })
    const pendingTab = statusTablist.getByRole('tab', { name: 'Pending' })
    const acceptedTab = statusTablist.getByRole('tab', { name: 'Accepted' })
    await expect(allTab).toHaveAttribute('aria-selected', 'true')

    await pendingTab.click()
    await expect(pendingTab).toHaveAttribute('aria-selected', 'true')
    await expect(rows).toHaveCount(2)
    const pendingReq = apiMock.getRequests().at(-1)
    expect(pendingReq.searchParams.status).toBe('pending')

    // Filter by Accepted tab
    await acceptedTab.click()
    await expect(acceptedTab).toHaveAttribute('aria-selected', 'true')
    await expect(rows).toHaveCount(1)
    await expect(rows.first()).toContainText('samantha.carter@sgc.example.com')
    await expect(rows.first()).toContainText('Accepted')

    // Reset back to All tab
    await allTab.click()
    await expect(allTab).toHaveAttribute('aria-selected', 'true')
    await expect(rows).toHaveCount(5)

    // Sort by Email ascending
    await page.getByRole('button', { name: 'Email' }).click()
    const sortReq = apiMock.getRequests().at(-1)
    expect(sortReq.searchParams.sort).toBe('email')
    expect(sortReq.searchParams.order).toBe('asc')
    await expect(rows.first()).toContainText('george.hammond@sgc.example.com')

    // Search by email
    const searchInput = page.getByPlaceholder('Search...')
    await searchInput.fill('fraiser')
    await expect(rows).toHaveCount(1)
    await expect(rows.first()).toContainText('janet.fraiser@sgc.example.com')
    await expect(rows.first()).toContainText('Expired')

    // Empty search state and clear
    await searchInput.fill('apophis@goauld.example.com')
    await expect(page.getByText('No invitations match "apophis@goauld.example.com".')).toBeVisible()
    await page.getByRole('button', { name: 'Clear search' }).click()
    await expect(rows).toHaveCount(5)

    // Export CSV and JSON
    await page.getByRole('button', { name: 'Download' }).click()
    const [csvDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'CSV' }).click()
    ])
    expect(csvDownload.suggestedFilename()).toMatch(/^invitations-\d{4}-\d{2}-\d{2}\.csv$/)

    await page.getByRole('button', { name: 'Download' }).click()
    const [jsonDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'JSON' }).click()
    ])
    expect(jsonDownload.suggestedFilename()).toMatch(/^invitations-\d{4}-\d{2}-\d{2}\.json$/)
  })

  test('should allow Owner to send a new invitation and revoke a pending invitation', async ({
    page
  }) => {
    await authenticatePage(page, FIXTURE_USERS.JACK_ONEIL)
    const apiMock = await setupUsersApi(page)
    await page.goto('/workspace/invitations')

    await page.getByRole('button', { name: 'Invite User' }).click()

    const dialog = page.locator('dialog.workspace-invitation-dialog[open]')
    await expect(dialog).toBeVisible()
    await expect(dialog.getByRole('heading', { name: 'Invite User', level: 1 })).toBeVisible()

    // Duplicate pending email error keeps dialog open
    await dialog.getByLabel('Email').fill('walter.harriman@sgc.example.com')
    await dialog.getByRole('button', { name: 'Send Invitation' }).click()
    await expect(dialog.locator('.alert-danger')).toContainText(
      'an active invitation already exists for this email'
    )

    // Create new invitation
    await dialog.getByLabel('Email').fill('cameron.mitchell@sgc.example.com')
    await dialog.getByLabel('Role').selectOption('4')
    await dialog.getByRole('button', { name: 'Send Invitation' }).click()

    await expect(dialog).toBeHidden()
    const postReq = apiMock
      .getRequests()
      .filter((req) => req.method === 'POST' && /\/v1\/users\/invitations\/?$/.test(req.pathname))
      .at(-1)
    expect(postReq.body).toEqual({
      email: 'cameron.mitchell@sgc.example.com',
      role: 4
    })

    await expect(page.locator('.alert-success')).toContainText(
      'Invitation sent to cameron.mitchell@sgc.example.com.'
    )
    await expect(page.locator('tbody tr')).toHaveCount(6)
    await expect(page.locator('tbody tr').first()).toContainText('cameron.mitchell@sgc.example.com')
    await expect(page.locator('tbody tr').first()).toContainText('Admin')

    // Revoke pending invitation
    await page
      .getByRole('button', { name: 'Revoke invitation for walter.harriman@sgc.example.com' })
      .click()

    const confirmDialog = page.locator('dialog.confirm-dialog[open]')
    await expect(confirmDialog).toBeVisible()
    await expect(confirmDialog).toContainText('walter.harriman@sgc.example.com')
    await confirmDialog.getByRole('button', { name: 'Revoke' }).click()

    await expect(confirmDialog).toBeHidden()
    await expect(page.locator('.alert-success')).toContainText(
      'Invitation for walter.harriman@sgc.example.com revoked.'
    )

    const walterRow = page.locator('tbody tr', { hasText: 'walter.harriman@sgc.example.com' })
    await expect(walterRow).toContainText('Revoked')
    await expect(
      walterRow.getByRole('button', { name: /Revoke invitation/ })
    ).toHaveCount(0)
  })

  test('should enforce role hierarchy for Admin (Samantha Carter) when creating and revoking invitations', async ({
    page
  }) => {
    await authenticatePage(page, FIXTURE_USERS.SAMANTHA_CARTER)
    await setupUsersApi(page)
    await page.goto('/workspace/invitations')

    // Can revoke Member invitation, but cannot revoke Manager invitation
    const walterRow = page.locator('tbody tr', { hasText: 'walter.harriman@sgc.example.com' })
    await expect(
      walterRow.getByRole('button', { name: 'Revoke invitation for walter.harriman@sgc.example.com' })
    ).toBeVisible()

    const hammondRow = page.locator('tbody tr', { hasText: 'george.hammond@sgc.example.com' })
    await expect(
      hammondRow.getByRole('button', { name: /Revoke invitation/ })
    ).toHaveCount(0)

    // Invite dialog only shows roles below Admin
    await page.getByRole('button', { name: 'Invite User' }).click()
    const dialog = page.locator('dialog.workspace-invitation-dialog[open]')
    await expect(dialog).toBeVisible()
    const roleOptions = await dialog.getByLabel('Role').locator('option').allTextContents()
    expect(roleOptions).toEqual(['Member', 'Read-only', 'Billing'])
  })

  test('should pre-fill email and display assigned role badge on invited signup page', async ({
    page
  }) => {
    const inviteId = 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11'
    let signupPayload = null

    await page.route(`**/auth/invitation/${inviteId}`, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          status: 'success',
          data: {
            id: inviteId,
            email: 'walter.harriman@sgc.example.com',
            role: 3,
            created_by: FIXTURE_USERS.JACK_ONEIL.id,
            user_id: null,
            created_at: '2026-12-10T09:00:00Z',
            opened_at: '2026-12-10T09:15:00Z',
            deleted_at: null,
            expired_at: FUTURE_EXPIRY
          }
        })
      })
    })

    await page.route('**/auth/signup', async (route) => {
      signupPayload = JSON.parse(route.request().postData())
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          status: 'success',
          data: {
            token: MOCK_JWT,
            user: {
              id: '88e7257a-b21c-11ee-9a7a-5ab75f0c1cab',
              email: signupPayload.email,
              name: signupPayload.name,
              surname: signupPayload.surname,
              position: signupPayload.position,
              picture: null,
              role: 3,
              created_at: '2026-12-12T16:40:00Z',
              updated_at: null,
              confirmed_at: '2026-12-12T16:40:00Z',
              deleted_at: null
            }
          }
        })
      })
    })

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

    await page.goto(`/signup/${inviteId}`)

    await expect(page.getByRole('heading', { name: 'Invitation', level: 3 })).toBeVisible()
    await expect(page.locator('.badge', { hasText: 'Billing' })).toBeVisible()
    await expect(page.getByPlaceholder('Email')).toHaveValue('walter.harriman@sgc.example.com')

    await page.getByPlaceholder('Password', { exact: true }).fill('stargate123')
    await page.getByPlaceholder('Repeated Password').fill('stargate123')
    await page.getByPlaceholder('Name', { exact: true }).fill('Walter')
    await page.getByPlaceholder('Surname', { exact: true }).fill('Harriman')
    await page.getByRole('button', { name: 'Sign Up' }).click()

    await expect(page).toHaveURL(/\/dashboard$/)
    expect(signupPayload).toMatchObject({
      email: 'walter.harriman@sgc.example.com',
      name: 'Walter',
      surname: 'Harriman',
      position: null,
      invitation_id: inviteId
    })
  })
})

test.describe('Workspace User Deletion & Role Hierarchy', () => {
  const MANAGER_HAMMOND = {
    id: '77e7257a-b21c-11ee-9a7a-5ab75f0c1cab',
    email: 'george.hammond@sgc.example.com',
    name: 'George',
    surname: 'Hammond',
    position: 'Major General',
    picture: null,
    role: 5,
    created_at: '2024-01-01 01:01:01',
    updated_at: '2026-02-05 13:12:16',
    confirmed_at: '2024-01-01 01:01:01',
    deleted_at: null
  }

  const SECOND_OWNER_LANDRY = {
    id: '88e7257a-b21c-11ee-9a7a-5ab75f0c1cab',
    email: 'hank.landry@sgc.example.com',
    name: 'Hank',
    surname: 'Landry',
    position: 'Major General',
    picture: null,
    role: 6,
    created_at: '2024-02-01 01:01:01',
    updated_at: '2026-02-05 13:12:16',
    confirmed_at: '2024-02-01 01:01:01',
    deleted_at: null
  }

  const EXTENDED_USERS = [
    FIXTURE_USERS.JACK_ONEIL,
    SECOND_OWNER_LANDRY,
    MANAGER_HAMMOND,
    FIXTURE_USERS.SAMANTHA_CARTER,
    FIXTURE_USERS.TEALC,
    FIXTURE_USERS.DANIEL_JACKSON
  ]

  test('should allow Owner to delete other users (including another Owner) from list and profile, while blocking self-deletion', async ({
    page
  }) => {
    await authenticatePage(page, FIXTURE_USERS.JACK_ONEIL)
    const apiMock = await setupUsersApi(page, { initialUsers: EXTENDED_USERS })
    await page.goto('/workspace/users')

    // Self row has no Delete button
    const selfRow = page.locator('tbody tr', { hasText: 'jack.oneil@sgc.example.com' })
    await expect(selfRow.getByRole('button', { name: /Delete/ })).toHaveCount(0)

    // Owner can delete another Owner, Manager, Admin, and Member
    const landryRow = page.locator('tbody tr', { hasText: 'hank.landry@sgc.example.com' })
    await expect(landryRow.getByRole('button', { name: 'Delete Hank Landry' })).toBeVisible()

    // Delete another Owner from Workspace Users list
    await landryRow.getByRole('button', { name: 'Delete Hank Landry' }).click()
    const confirmDialog = page.locator('dialog.confirm-dialog[open]')
    await expect(confirmDialog).toBeVisible()
    await expect(confirmDialog).toContainText('Hank Landry')
    await confirmDialog.getByRole('button', { name: 'Delete' }).click()

    await expect(confirmDialog).toBeHidden()
    const deleteReq = apiMock
      .getRequests()
      .filter((req) => req.method === 'DELETE' && req.pathname.endsWith(SECOND_OWNER_LANDRY.id))
    expect(deleteReq).toHaveLength(1)

    await expect(page.locator('.alert-success')).toContainText(
      'User "Hank Landry" deleted successfully.'
    )
    await expect(page.locator('tbody tr', { hasText: 'hank.landry@sgc.example.com' })).toHaveCount(
      0
    )

    // Delete another user from their ProfileView and redirect back with notice
    await page.goto(`/users/${FIXTURE_USERS.TEALC.id}`)
    await expect(page.getByRole('heading', { name: "Teal'c Chulak", level: 1 })).toBeVisible()
    await page.getByRole('button', { name: 'Delete User' }).click()

    const profileConfirm = page.locator('dialog.confirm-dialog[open]')
    await expect(profileConfirm).toBeVisible()
    await profileConfirm.getByRole('button', { name: 'Delete' }).click()

    await expect(page).toHaveURL(/\/workspace\/users$/)
    await expect(page.locator('.alert-success')).toContainText(
      'User "Teal\'c Chulak" deleted successfully.'
    )
    await expect(
      page.locator('tbody tr', { hasText: 'tealc.of.chulak@sgc.example.com' })
    ).toHaveCount(0)

    // Own profile via /users/:ownId never shows Delete User
    await page.goto(`/users/${FIXTURE_USERS.JACK_ONEIL.id}`)
    await expect(page.getByRole('heading', { name: "Jack O'Neil", level: 1 })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Delete User' })).toHaveCount(0)
  })

  test('should enforce strict Manager (role 5) hierarchy across user creation, deletion, and invitations', async ({
    page
  }) => {
    await authenticatePage(page, MANAGER_HAMMOND)
    await setupUsersApi(page, { initialUsers: EXTENDED_USERS })
    await page.goto('/workspace/users')

    // Manager can assign Member, Read-only, Billing, Admin — NOT Manager or Owner
    await page.getByRole('button', { name: 'Add User' }).click()
    const userDialog = page.locator('dialog.workspace-user-dialog[open]')
    const assignable = await userDialog.getByLabel('Role').locator('option').allTextContents()
    expect(assignable).toEqual(['Member', 'Read-only', 'Billing', 'Admin'])
    await userDialog.getByRole('button', { name: 'Cancel' }).click()

    // Manager cannot delete Owner or self (Manager), CAN delete Admin and Member
    await expect(
      page
        .locator('tbody tr', { hasText: 'jack.oneil@sgc.example.com' })
        .getByRole('button', { name: /Delete/ })
    ).toHaveCount(0)
    await expect(
      page
        .locator('tbody tr', { hasText: 'george.hammond@sgc.example.com' })
        .getByRole('button', { name: /Delete/ })
    ).toHaveCount(0)
    await expect(
      page
        .locator('tbody tr', { hasText: 'samantha.carter@sgc.example.com' })
        .getByRole('button', { name: 'Delete Samantha Carter' })
    ).toBeVisible()
    await expect(
      page
        .locator('tbody tr', { hasText: 'tealc.of.chulak@sgc.example.com' })
        .getByRole('button', { name: "Delete Teal'c Chulak" })
    ).toBeVisible()

    // On Invitations, Manager can revoke Member invite but NOT Manager invite
    await page.goto('/workspace/invitations')
    await expect(
      page
        .locator('tbody tr', { hasText: 'walter.harriman@sgc.example.com' })
        .getByRole('button', { name: /Revoke invitation/ })
    ).toBeVisible()
    await expect(
      page
        .locator('tbody tr', { hasText: 'george.hammond@sgc.example.com' })
        .getByRole('button', { name: /Revoke invitation/ })
    ).toHaveCount(0)
  })

  test('should enforce strict Admin (role 4) hierarchy on user deletion in list and profile', async ({
    page
  }) => {
    await authenticatePage(page, FIXTURE_USERS.SAMANTHA_CARTER)
    await setupUsersApi(page, { initialUsers: EXTENDED_USERS })
    await page.goto('/workspace/users')

    // Admin cannot delete Owner, Manager, or self (Admin); CAN delete Member
    await expect(
      page
        .locator('tbody tr', { hasText: 'jack.oneil@sgc.example.com' })
        .getByRole('button', { name: /Delete/ })
    ).toHaveCount(0)
    await expect(
      page
        .locator('tbody tr', { hasText: 'george.hammond@sgc.example.com' })
        .getByRole('button', { name: /Delete/ })
    ).toHaveCount(0)
    await expect(
      page
        .locator('tbody tr', { hasText: 'samantha.carter@sgc.example.com' })
        .getByRole('button', { name: /Delete/ })
    ).toHaveCount(0)
    await expect(
      page
        .locator('tbody tr', { hasText: 'tealc.of.chulak@sgc.example.com' })
        .getByRole('button', { name: "Delete Teal'c Chulak" })
    ).toBeVisible()

    // On Owner's profile, Admin does not see Delete User
    await page.goto(`/users/${FIXTURE_USERS.JACK_ONEIL.id}`)
    await expect(page.getByRole('heading', { name: "Jack O'Neil", level: 1 })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Delete User' })).toHaveCount(0)

    // On Member's profile, Admin sees Delete User
    await page.goto(`/users/${FIXTURE_USERS.TEALC.id}`)
    await expect(page.getByRole('heading', { name: "Teal'c Chulak", level: 1 })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Delete User' })).toBeVisible()
  })
})
