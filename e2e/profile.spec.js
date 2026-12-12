import { test, expect } from '@playwright/test'
import { FIXTURE_USERS } from './fixtures/users.js'

const MOCK_JWT =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIwNWU3MjU3YS1iMjFjLTExZWUtOWE3YS01YWI3NWYwYzFjYWIiLCJleHAiOjQ3MzM1MTA0MDB9.signature'

const ALL_USERS = {
  [FIXTURE_USERS.JACK_ONEIL.id]: FIXTURE_USERS.JACK_ONEIL,
  [FIXTURE_USERS.SAMANTHA_CARTER.id]: FIXTURE_USERS.SAMANTHA_CARTER,
  [FIXTURE_USERS.TEALC.id]: FIXTURE_USERS.TEALC,
  [FIXTURE_USERS.DANIEL_JACKSON.id]: FIXTURE_USERS.DANIEL_JACKSON
}

const authenticatePage = async (page, user = FIXTURE_USERS.JACK_ONEIL) => {
  await page.addInitScript(
    ({ token, currentUser }) => {
      localStorage.setItem('binbogami_token', token)
      localStorage.setItem('binbogami_user', JSON.stringify(currentUser))
    },
    { token: MOCK_JWT, currentUser: user }
  )
}

const setupProfileApis = async (page, { meUser = FIXTURE_USERS.JACK_ONEIL } = {}) => {
  let currentMe = { ...meUser }
  const requests = []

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

  await page.route('**/v1/users/**', async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    const pathname = url.pathname
    requests.push({ method: request.method(), pathname })

    if (/\/v1\/users\/me\/?$/.test(pathname) && request.method() === 'GET') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ status: 'success', data: currentMe })
      })
      return
    }

    const idMatch = pathname.match(/\/v1\/users\/([^/]+)$/)
    if (idMatch && request.method() === 'GET') {
      const matched = ALL_USERS[idMatch[1]]
      if (!matched) {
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
        body: JSON.stringify({ status: 'success', data: matched })
      })
      return
    }

    await route.continue()
  })

  return {
    getRequests: () => requests,
    setMe: (nextUser) => {
      currentMe = { ...nextUser }
    }
  }
}

test.describe('User Profile & Account Settings', () => {
  test.beforeEach(async ({ page }) => {
    await authenticatePage(page)
  })

  test('should navigate to own profile from user menu and display Tabler profile sections', async ({
    page
  }) => {
    const api = await setupProfileApis(page)
    await page.goto('/dashboard')

    await page.getByRole('link', { name: 'Open user menu' }).click()
    await page.getByRole('link', { name: 'Profile', exact: true }).click()

    await expect(page).toHaveURL(/\/users$/)
    await expect(page.getByRole('heading', { name: "Jack O'Neil", level: 1 })).toBeVisible()
    await expect(page.locator('.page-header')).toContainText('Colonel')
    await expect(page.locator('.page-header')).toContainText('Owner')
    await expect(page.locator('.page-header')).toContainText('Active')
    await expect(page.locator('.page-header')).toContainText('jack.oneil@sgc.example.com')

    await expect(page.getByRole('heading', { name: 'Profile Details', level: 2 })).toBeVisible()
    await expect(page.locator('.datagrid')).toContainText('Jack')
    await expect(page.locator('.datagrid')).toContainText("O'Neil")
    await expect(page.locator('.datagrid')).toContainText('Colonel')

    await expect(page.getByRole('heading', { name: 'Account Activity', level: 2 })).toBeVisible()
    await expect(page.locator('.timeline')).toContainText('Profile updated')
    await expect(page.locator('.timeline')).toContainText('Account confirmed')
    await expect(page.locator('.timeline')).toContainText('Account created')

    await expect(page.getByRole('heading', { name: 'Basic info', level: 2 })).toBeVisible()
    await expect(page.locator('.list-icon')).toContainText('Colonel')
    await expect(page.locator('code')).toHaveText(FIXTURE_USERS.JACK_ONEIL.id)

    expect(api.getRequests().some((req) => req.pathname.endsWith('/v1/users/me'))).toBe(true)

    // Own profile shows Account Settings CTA
    await page.getByRole('link', { name: 'Account Settings' }).click()
    await expect(page).toHaveURL(/\/users\/settings$/)
    await expect(page.getByRole('heading', { name: 'Account Settings', level: 1 })).toBeVisible()
  })

  test('should display another user profile with role, status, and pending confirmation state', async ({
    page
  }) => {
    await setupProfileApis(page)

    await page.goto(`/users/${FIXTURE_USERS.SAMANTHA_CARTER.id}`)
    await expect(page.getByRole('heading', { name: 'Samantha Carter', level: 1 })).toBeVisible()
    await expect(page.locator('.page-header')).toContainText('Major')
    await expect(page.locator('.page-header')).toContainText('Admin')
    await expect(page.locator('.page-header')).toContainText('Active')
    await expect(page.getByRole('link', { name: 'Workspace Users' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Account Settings' })).toHaveCount(0)

    // Pending user (Daniel Jackson)
    await page.goto(`/users/${FIXTURE_USERS.DANIEL_JACKSON.id}`)
    await expect(page.getByRole('heading', { name: 'Daniel Jackson', level: 1 })).toBeVisible()
    await expect(page.locator('.page-header')).toContainText('Pending')
    await expect(page.locator('.timeline')).toContainText('Confirmation pending')
  })

  test('should display error alert and support retry when loading a missing user profile', async ({
    page
  }) => {
    let attempts = 0
    await page.route('**/v1/users/*', async (route) => {
      attempts += 1
      if (attempts === 1) {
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
        body: JSON.stringify({ status: 'success', data: FIXTURE_USERS.TEALC })
      })
    })

    await page.goto(`/users/${FIXTURE_USERS.TEALC.id}`)
    const alert = page.locator('.alert-danger')
    await expect(alert).toBeVisible()
    await expect(alert).toContainText('user not found')

    await page.getByRole('button', { name: 'Retry' }).click()
    await expect(page.getByRole('heading', { name: "Teal'c Chulak", level: 1 })).toBeVisible()
    await expect(page.locator('.list-icon')).toContainText('Not specified')
  })

  test('should render Account Settings My Account section and refresh profile from API', async ({
    page
  }) => {
    const api = await setupProfileApis(page)
    await page.goto('/users/settings')

    await expect(page.getByRole('heading', { name: 'Account Settings', level: 1 })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'My Account', level: 2 })).toBeVisible()
    await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Jack')
    await expect(page.getByLabel('Surname', { exact: true })).toHaveValue("O'Neil")
    await expect(page.getByLabel('Position', { exact: true })).toHaveValue('Colonel')
    await expect(page.getByLabel('Email', { exact: true })).toHaveValue(
      'jack.oneil@sgc.example.com'
    )

    api.setMe({
      ...FIXTURE_USERS.JACK_ONEIL,
      position: 'Brigadier General'
    })

    await page.getByRole('button', { name: 'Refresh Profile' }).click()
    await expect(page.getByRole('status')).toContainText('Profile details refreshed.')
    await expect(page.getByLabel('Position', { exact: true })).toHaveValue('Brigadier General')
  })

  test('should send password reset email and sign out from Security settings section', async ({
    page
  }) => {
    await setupProfileApis(page)
    let forgotPayload = null

    await page.route('**/auth/forgot-password', async (route) => {
      forgotPayload = JSON.parse(route.request().postData())
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          status: 'success',
          data: {
            id: '550e8400-e29b-41d4-a716-446655440000',
            user_id: FIXTURE_USERS.JACK_ONEIL.id,
            created_at: '2026-12-12T12:00:00Z',
            opened_at: null
          }
        })
      })
    })

    await page.goto('/users/settings')
    await page.getByRole('navigation', { name: 'Account settings' }).getByRole('link', { name: 'Security' }).click()

    await expect(page).toHaveURL(/\/users\/settings\?section=security$/)
    await expect(page.getByRole('heading', { name: 'Security', level: 2 })).toBeVisible()

    await page.getByRole('button', { name: 'Send password reset email' }).click()
    expect(forgotPayload).toEqual({ email: FIXTURE_USERS.JACK_ONEIL.email })
    await expect(page.getByRole('status')).toContainText(
      `Password reset instructions have been sent to ${FIXTURE_USERS.JACK_ONEIL.email}.`
    )

    await page.getByRole('button', { name: 'Sign Out' }).click()
    await expect(page).toHaveURL(/\/$/)
  })

  test('should switch color scheme in Appearance settings and persist in localStorage', async ({
    page
  }) => {
    await setupProfileApis(page)
    await page.goto('/users/settings?section=appearance')

    await expect(page.getByRole('heading', { name: 'Appearance', level: 2 })).toBeVisible()

    await page.locator('label.form-imagecheck', { hasText: 'Dark' }).click()
    await expect(page.getByRole('radio', { name: /Dark/ })).toBeChecked()
    await expect(page.locator('html')).toHaveAttribute('data-bs-theme', 'dark')
    expect(await page.evaluate(() => localStorage.getItem('tabler-theme'))).toBe('dark')

    await page.locator('label.form-imagecheck', { hasText: 'Light' }).click()
    await expect(page.getByRole('radio', { name: /Light/ })).toBeChecked()
    await expect(page.locator('html')).not.toHaveAttribute('data-bs-theme', 'dark')
    expect(await page.evaluate(() => localStorage.getItem('tabler-theme'))).toBe('light')

    await page.getByRole('button', { name: 'Reset to System Default' }).click()
    await expect(page.getByRole('radio', { name: /Auto/ })).toBeChecked()
    expect(await page.evaluate(() => localStorage.getItem('tabler-theme'))).toBe('auto')
  })
})
