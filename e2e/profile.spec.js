import { expect, test } from '@playwright/test'
import { FIXTURE_USERS } from './fixtures/users.js'

const MOCK_JWT =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIwNWU3MjU3YS1iMjFjLTExZWUtOWE3YS01YWI3NWYwYzFjYWIiLCJleHAiOjQ3MzM1MTA0MDB9.signature'

// Minimal valid 1x1 PNG buffer
const TINY_PNG_BUFFER = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64'
)

const authenticatePage = async (page, user = FIXTURE_USERS.JACK_ONEIL) => {
  await page.addInitScript(
    ({ token, currentUser }) => {
      localStorage.setItem('binbogami_token', token)
      localStorage.setItem('binbogami_user', JSON.stringify(currentUser))
    },
    { token: MOCK_JWT, currentUser: user }
  )
}

const parseMultipartFile = (rawBody = '') => {
  const fileMatch = rawBody.match(/name="file"; filename="([^"]+)"/)
  const contentTypeMatch = rawBody.match(
    /name="file"; filename="[^"]+"\r?\nContent-Type: ([^\r\n]+)/
  )
  return {
    fileName: fileMatch?.[1] || null,
    mimeType: contentTypeMatch?.[1]?.trim() || 'image/png'
  }
}

const setupProfileApis = async (
  page,
  { meUser = FIXTURE_USERS.JACK_ONEIL, extraUsers = {} } = {}
) => {
  let currentMe = { ...meUser }
  let pictureCounter = 0
  const usersById = {
    [FIXTURE_USERS.JACK_ONEIL.id]: { ...FIXTURE_USERS.JACK_ONEIL },
    [FIXTURE_USERS.SAMANTHA_CARTER.id]: { ...FIXTURE_USERS.SAMANTHA_CARTER },
    [FIXTURE_USERS.TEALC.id]: { ...FIXTURE_USERS.TEALC },
    [FIXTURE_USERS.DANIEL_JACKSON.id]: { ...FIXTURE_USERS.DANIEL_JACKSON },
    ...extraUsers
  }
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
    const method = request.method()
    const postDataBuffer = request.postDataBuffer()
    const rawBody = postDataBuffer ? postDataBuffer.toString('latin1') : ''

    requests.push({
      method,
      pathname,
      body:
        method === 'PUT' && request.postData()
          ? JSON.parse(request.postData())
          : null,
      multipart: method === 'POST' ? parseMultipartFile(rawBody) : null
    })

    // /v1/users/me/picture
    if (/\/v1\/users\/me\/picture\/?$/.test(pathname)) {
      if (method === 'GET') {
        if (!currentMe.picture) {
          await route.fulfill({
            status: 404,
            contentType: 'application/json',
            body: JSON.stringify({ status: 'error', message: 'profile picture not found' })
          })
          return
        }
        await route.fulfill({
          status: 200,
          contentType: 'image/png',
          headers: {
            'Content-Disposition': `inline; filename=${currentMe.id}.png`,
            'X-Content-Type-Options': 'nosniff',
            'Cache-Control': 'private, no-cache'
          },
          body: TINY_PNG_BUFFER
        })
        return
      }

      if (method === 'POST') {
        pictureCounter += 1
        currentMe = {
          ...currentMe,
          picture: `users/${currentMe.id}/avatar-${pictureCounter}.png`,
          updated_at: '2026-12-12T16:15:00Z'
        }
        usersById[currentMe.id] = { ...currentMe }

        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ status: 'success', data: currentMe })
        })
        return
      }

      if (method === 'DELETE') {
        if (!currentMe.picture) {
          await route.fulfill({
            status: 404,
            contentType: 'application/json',
            body: JSON.stringify({ status: 'error', message: 'profile picture not found' })
          })
          return
        }
        currentMe = {
          ...currentMe,
          picture: null,
          updated_at: '2026-12-12T16:20:00Z'
        }
        usersById[currentMe.id] = { ...currentMe }

        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ status: 'success', data: currentMe })
        })
        return
      }
    }

    // /v1/users/me
    if (/\/v1\/users\/me\/?$/.test(pathname)) {
      if (method === 'GET') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ status: 'success', data: currentMe })
        })
        return
      }

      if (method === 'PUT') {
        const payload = JSON.parse(request.postData() || '{}')
        const name = typeof payload.name === 'string' ? payload.name.trim() : ''
        const surname = typeof payload.surname === 'string' ? payload.surname.trim() : ''
        const position =
          typeof payload.position === 'string' && payload.position.trim()
            ? payload.position.trim()
            : null

        if (name.length < 3 || surname.length < 3 || (position && position.length < 3)) {
          await route.fulfill({
            status: 422,
            contentType: 'application/json',
            body: JSON.stringify({ status: 'error', message: 'validation error on profile fields' })
          })
          return
        }

        currentMe = {
          ...currentMe,
          name,
          surname,
          position,
          updated_at: '2026-12-12T16:10:00Z'
        }
        usersById[currentMe.id] = { ...currentMe }

        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ status: 'success', data: currentMe })
        })
        return
      }
    }

    // /v1/users/:id/picture
    const pictureMatch = pathname.match(/\/v1\/users\/([^/]+)\/picture$/)
    if (pictureMatch && method === 'GET') {
      const matched = usersById[pictureMatch[1]]
      if (!matched || !matched.picture) {
        await route.fulfill({
          status: 404,
          contentType: 'application/json',
          body: JSON.stringify({ status: 'error', message: 'profile picture not found' })
        })
        return
      }
      await route.fulfill({
        status: 200,
        contentType: 'image/png',
        headers: {
          'Content-Disposition': `inline; filename=${matched.id}.png`,
          'X-Content-Type-Options': 'nosniff',
          'Cache-Control': 'private, no-cache'
        },
        body: TINY_PNG_BUFFER
      })
      return
    }

    // /v1/users/:id
    const idMatch = pathname.match(/\/v1\/users\/([^/]+)$/)
    if (idMatch && method === 'GET') {
      const matched = usersById[idMatch[1]]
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
      usersById[currentMe.id] = { ...currentMe }
    }
  }
}

test.describe('User Profile & Account Settings', () => {
  test.beforeEach(async ({ page }) => {
    await authenticatePage(page)
  })

  test('should navigate to streamlined own profile and open Account Settings', async ({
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

    await expect(page.getByRole('heading', { name: 'Account Details', level: 2 })).toBeVisible()
    await expect(page.locator('.datagrid')).toContainText('jack.oneil@sgc.example.com')
    await expect(page.locator('.datagrid')).toContainText('Colonel')
    await expect(page.locator('code')).toHaveText(FIXTURE_USERS.JACK_ONEIL.id)

    expect(api.getRequests().some((req) => req.pathname.endsWith('/v1/users/me'))).toBe(true)

    // Own profile shows Edit Profile CTA leading to Account Settings
    await page.getByRole('link', { name: 'Edit Profile' }).click()
    await expect(page).toHaveURL(/\/users\/settings$/)
    await expect(page.getByRole('heading', { name: 'Account Settings', level: 1 })).toBeVisible()
  })

  test('should display another user profile with picture, role, status, and pending confirmation state', async ({
    page
  }) => {
    const api = await setupProfileApis(page, {
      extraUsers: {
        [FIXTURE_USERS.SAMANTHA_CARTER.id]: {
          ...FIXTURE_USERS.SAMANTHA_CARTER,
          picture: `users/${FIXTURE_USERS.SAMANTHA_CARTER.id}/avatar.png`
        }
      }
    })

    await page.goto(`/users/${FIXTURE_USERS.SAMANTHA_CARTER.id}`)
    await expect(page.getByRole('heading', { name: 'Samantha Carter', level: 1 })).toBeVisible()
    await expect(page.locator('.page-header')).toContainText('Major')
    await expect(page.locator('.page-header')).toContainText('Admin')
    await expect(page.locator('.page-header')).toContainText('Active')
    await expect(page.locator('.page-header img.user-avatar-img')).toHaveAttribute('src', /^blob:/)
    await expect(page.getByRole('link', { name: 'Workspace Users' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Edit Profile' })).toHaveCount(0)
    expect(
      api
        .getRequests()
        .some((req) =>
          req.pathname.endsWith(`/v1/users/${FIXTURE_USERS.SAMANTHA_CARTER.id}/picture`)
        )
    ).toBe(true)

    // Pending user (Daniel Jackson)
    await page.goto(`/users/${FIXTURE_USERS.DANIEL_JACKSON.id}`)
    await expect(page.getByRole('heading', { name: 'Daniel Jackson', level: 1 })).toBeVisible()
    await expect(page.locator('.page-header')).toContainText('Pending')
    await expect(page.locator('.datagrid')).toContainText('Pending')
  })

  test('should display error alert and support reload when loading a missing user profile', async ({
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

    await page.getByRole('button', { name: 'Reload' }).click()
    await expect(page.getByRole('heading', { name: "Teal'c Chulak", level: 1 })).toBeVisible()
    await expect(page.locator('.datagrid')).toContainText('Not specified')
  })

  test('should validate and update basic profile information in Account Settings', async ({
    page
  }) => {
    const api = await setupProfileApis(page)
    await page.goto('/users/settings')

    await expect(page.getByRole('heading', { name: 'Account Settings', level: 1 })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'My Account', level: 2 })).toBeVisible()

    const nameInput = page.getByLabel('Name', { exact: true })
    const surnameInput = page.getByLabel('Surname', { exact: true })
    const positionInput = page.getByLabel('Position', { exact: true })
    const emailInput = page.getByLabel('Email', { exact: true })

    await expect(nameInput).toHaveValue('Jack')
    await expect(surnameInput).toHaveValue("O'Neil")
    await expect(positionInput).toHaveValue('Colonel')
    await expect(emailInput).toHaveValue('jack.oneil@sgc.example.com')
    await expect(emailInput).toHaveAttribute('readonly', '')

    // Trigger client-side validation for short name and position
    await nameInput.fill('Jo')
    await positionInput.fill('SG')
    await page.getByRole('button', { name: 'Save Changes' }).click()

    await expect(page.getByText('Name must be at least 3 characters.')).toBeVisible()
    await expect(
      page.getByText('Position must be at least 3 characters, or leave blank.')
    ).toBeVisible()
    await expect(nameInput).toBeFocused()
    expect(api.getRequests().filter((req) => req.method === 'PUT')).toHaveLength(0)

    // Reset restores saved values
    await page.getByRole('button', { name: 'Reset' }).click()
    await expect(nameInput).toHaveValue('Jack')
    await expect(positionInput).toHaveValue('Colonel')

    // Submit valid profile update with trimmed values
    await nameInput.fill('  Jonathan  ')
    await surnameInput.fill("O'Neill")
    await positionInput.fill('Brigadier General')
    await page.getByRole('button', { name: 'Save Changes' }).click()

    await expect(page.getByRole('status')).toContainText('Profile updated successfully.')
    await expect(nameInput).toHaveValue('Jonathan')
    await expect(surnameInput).toHaveValue("O'Neill")
    await expect(positionInput).toHaveValue('Brigadier General')

    const putReq = api
      .getRequests()
      .find((req) => req.method === 'PUT' && req.pathname.endsWith('/v1/users/me'))
    expect(putReq).toBeTruthy()
    expect(putReq.body).toEqual({
      name: 'Jonathan',
      surname: "O'Neill",
      position: 'Brigadier General'
    })

    // Navbar updates immediately with new name & position
    await expect(page.locator('header')).toContainText("Jonathan O'Neill")
    await expect(page.locator('header')).toContainText('Brigadier General')

    // Clearing position sends null
    await positionInput.fill('   ')
    await page.getByRole('button', { name: 'Save Changes' }).click()
    await expect(page.getByRole('status')).toContainText('Profile updated successfully.')
    await expect(positionInput).toHaveValue('')

    const clearPutReq = api
      .getRequests()
      .filter((req) => req.method === 'PUT' && req.pathname.endsWith('/v1/users/me'))
      .at(-1)
    expect(clearPutReq.body).toEqual({
      name: 'Jonathan',
      surname: "O'Neill",
      position: null
    })
  })

  test('should validate, upload, display, and remove profile picture in Account Settings', async ({
    page
  }) => {
    const api = await setupProfileApis(page)
    await page.goto('/users/settings')

    await expect(page.getByRole('button', { name: 'Upload Photo' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Remove Photo' })).toHaveCount(0)

    const fileInput = page.locator('input[name="file"]')

    // Reject unsupported file format without calling backend
    await fileInput.setInputFiles({
      name: 'notes.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('SGC field report')
    })
    await expect(page.getByText(/Unsupported image format/)).toBeVisible()
    expect(api.getRequests().filter((req) => req.method === 'POST')).toHaveLength(0)

    // Upload valid PNG profile picture
    await fileInput.setInputFiles({
      name: 'jack-oneil.png',
      mimeType: 'image/png',
      buffer: TINY_PNG_BUFFER
    })

    await expect(page.getByRole('status')).toContainText('Profile picture updated.')
    await expect(page.getByRole('button', { name: 'Change Photo' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Remove Photo' })).toBeVisible()

    // Uploaded avatar renders in Settings and Navbar
    await expect(page.locator('.settings-view img.user-avatar-img')).toHaveAttribute('src', /^blob:/)
    await expect(page.locator('header img.user-avatar-img')).toHaveAttribute('src', /^blob:/)

    const uploadReq = api
      .getRequests()
      .find((req) => req.method === 'POST' && req.pathname.endsWith('/v1/users/me/picture'))
    expect(uploadReq).toBeTruthy()
    expect(uploadReq.multipart.fileName).toBe('jack-oneil.png')

    // Remove profile picture with confirmation
    await page.getByRole('button', { name: 'Remove Photo' }).click()
    const dialog = page.locator('dialog.confirm-dialog')
    await expect(dialog).toBeVisible()
    await dialog.getByRole('button', { name: 'Remove' }).click()

    await expect(dialog).not.toBeVisible()
    await expect(page.getByRole('status')).toContainText('Profile picture removed.')
    await expect(page.getByRole('button', { name: 'Upload Photo' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Remove Photo' })).toHaveCount(0)
    await expect(page.locator('.settings-view img.user-avatar-img')).toHaveCount(0)
    await expect(page.locator('header img.user-avatar-img')).toHaveCount(0)

    expect(
      api
        .getRequests()
        .some((req) => req.method === 'DELETE' && req.pathname.endsWith('/v1/users/me/picture'))
    ).toBe(true)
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
    await page
      .getByRole('navigation', { name: 'Account settings' })
      .getByRole('link', { name: 'Security' })
      .click()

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
