import { test, expect } from '@playwright/test'
import { FIXTURE_USERS } from './fixtures/users.js'

const MOCK_JWT =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIwNWU3MjU3YS1iMjFjLTExZWUtOWE3YS01YWI3NWYwYzFjYWIiLCJleHAiOjQ3MzM1MTA0MDB9.signature'

const authenticatePage = async (page) => {
  await page.addInitScript(
    ({ token, user }) => {
      localStorage.setItem('binbogami_token', token)
      localStorage.setItem('binbogami_user', JSON.stringify(user))
    },
    { token: MOCK_JWT, user: FIXTURE_USERS.JACK_ONEIL }
  )
}

const mockStatistics = async (page, { categories, locations }) => {
  const authHeaders = []

  await page.route('**/v1/categories/statistics', async (route) => {
    authHeaders.push({
      endpoint: 'categories',
      authorization: route.request().headers().authorization
    })

    if (categories?.status && categories.status !== 200) {
      await route.fulfill({
        status: categories.status,
        contentType: 'application/json',
        body: JSON.stringify(categories.body || { status: 'error', message: 'failed to load category statistics' })
      })
      return
    }

    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        status: 'success',
        data: categories
      })
    })
  })

  await page.route('**/v1/locations/statistics', async (route) => {
    authHeaders.push({
      endpoint: 'locations',
      authorization: route.request().headers().authorization
    })

    if (locations?.status && locations.status !== 200) {
      await route.fulfill({
        status: locations.status,
        contentType: 'application/json',
        body: JSON.stringify(locations.body || { status: 'error', message: 'failed to load location statistics' })
      })
      return
    }

    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        status: 'success',
        data: locations
      })
    })
  })

  return authHeaders
}

test.describe('Dashboard Statistics Widgets', () => {
  test.beforeEach(async ({ page }) => {
    await authenticatePage(page)
  })

  test('renders category and location statistics with trends and monthly comparison', async ({ page }) => {
    const authHeaders = await mockStatistics(page, {
      categories: {
        total: 12,
        current_month: 3,
        previous_month: 2,
        change: 1,
        change_percentage: 50
      },
      locations: {
        total: 26,
        current_month: 2,
        previous_month: 3,
        change: -1,
        change_percentage: -33.33
      }
    })

    await page.goto('/dashboard')

    const categoriesCard = page.locator('article.statistics-card').filter({ hasText: 'Categories' })
    const locationsCard = page.locator('article.statistics-card').filter({ hasText: 'Locations' })

    await expect(categoriesCard).toBeVisible()
    await expect(categoriesCard.locator('.h1')).toHaveText('12')
    await expect(categoriesCard.locator('.text-green')).toContainText('+50%')
    await expect(categoriesCard).toContainText('3 this month')
    await expect(categoriesCard).toContainText('2 last month')

    await expect(locationsCard).toBeVisible()
    await expect(locationsCard.locator('.h1')).toHaveText('26')
    await expect(locationsCard.locator('.text-red')).toContainText('-33.33%')
    await expect(locationsCard).toContainText('2 this month')
    await expect(locationsCard).toContainText('3 last month')

    expect(authHeaders).toEqual(
      expect.arrayContaining([
        { endpoint: 'categories', authorization: `Bearer ${MOCK_JWT}` },
        { endpoint: 'locations', authorization: `Bearer ${MOCK_JWT}` }
      ])
    )
  })

  test('handles zero baseline (null change_percentage) and zero change cleanly', async ({ page }) => {
    await mockStatistics(page, {
      categories: {
        total: 5,
        current_month: 5,
        previous_month: 0,
        change: 5,
        change_percentage: null
      },
      locations: {
        total: 0,
        current_month: 0,
        previous_month: 0,
        change: 0,
        change_percentage: 0
      }
    })

    await page.goto('/dashboard')

    const categoriesCard = page.locator('article.statistics-card').filter({ hasText: 'Categories' })
    const locationsCard = page.locator('article.statistics-card').filter({ hasText: 'Locations' })

    await expect(categoriesCard.locator('.h1')).toHaveText('5')
    await expect(categoriesCard.locator('.text-green')).toContainText('+5')
    await expect(categoriesCard).not.toContainText('null')

    await expect(locationsCard.locator('.h1')).toHaveText('0')
    await expect(locationsCard.locator('.text-secondary').first()).toContainText('0%')
    await expect(locationsCard).toContainText('0 this month')
    await expect(locationsCard).toContainText('0 last month')
  })

  test('shows error state with retry when an endpoint fails without blocking the other widget', async ({ page }) => {
    let categoryCalls = 0

    await page.route('**/v1/categories/statistics', async (route) => {
      categoryCalls += 1
      if (categoryCalls === 1) {
        await route.fulfill({
          status: 400,
          contentType: 'application/json',
          body: JSON.stringify({ status: 'error', message: 'failed to load category statistics' })
        })
        return
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          status: 'success',
          data: {
            total: 9,
            current_month: 4,
            previous_month: 2,
            change: 2,
            change_percentage: 100
          }
        })
      })
    })

    await page.route('**/v1/locations/statistics', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          status: 'success',
          data: {
            total: 14,
            current_month: 1,
            previous_month: 1,
            change: 0,
            change_percentage: 0
          }
        })
      })
    })

    await page.goto('/dashboard')

    const categoriesCard = page.locator('article.statistics-card').filter({ hasText: 'Categories' })
    const locationsCard = page.locator('article.statistics-card').filter({ hasText: 'Locations' })

    await expect(locationsCard.locator('.h1')).toHaveText('14')
    await expect(categoriesCard.getByRole('alert')).toContainText('failed to load category statistics')

    await categoriesCard.getByRole('button', { name: 'Retry' }).click()

    await expect(categoriesCard.locator('.h1')).toHaveText('9')
    await expect(categoriesCard.locator('.text-green')).toContainText('+100%')
    await expect(page).toHaveURL(/\/dashboard/)
  })

  test('navigates to categories and locations views from statistics cards', async ({ page }) => {
    await mockStatistics(page, {
      categories: {
        total: 12,
        current_month: 3,
        previous_month: 2,
        change: 1,
        change_percentage: 50
      },
      locations: {
        total: 26,
        current_month: 2,
        previous_month: 3,
        change: -1,
        change_percentage: -33.33
      }
    })

    await page.route('**/v1/categories?*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: [], metadata: { page: 1, pages: 1, limit: 25, total: 0 } })
      })
    })

    await page.route('**/v1/locations?*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: [], metadata: { page: 1, pages: 1, limit: 25, total: 0 } })
      })
    })

    await page.goto('/dashboard')

    await page.locator('article.statistics-card').filter({ hasText: 'Categories' }).click()
    await expect(page).toHaveURL(/\/categories/)

    await page.goto('/dashboard')
    await page.locator('article.statistics-card').filter({ hasText: 'Locations' }).click()
    await expect(page).toHaveURL(/\/locations/)
  })
})
