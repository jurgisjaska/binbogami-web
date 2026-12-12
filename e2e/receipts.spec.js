import { expect, test } from '@playwright/test'
import { FIXTURE_USERS } from './fixtures/users.js'

const MOCK_JWT =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIwNWU3MjU3YS1iMjFjLTExZWUtOWE3YS01YWI3NWYwYzFjYWIiLCJleHAiOjQ3MzM1MTA0MDB9.signature'

// Minimal valid 1x1 PNG buffer
const TINY_PNG_BUFFER = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64'
)

// Minimal valid PDF header buffer
const TINY_PDF_BUFFER = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n')

const INITIAL_RECEIPTS = [
  {
    id: 'rcpt-1',
    file_path: 'receipts/2026/01/rcpt-1.jpg',
    file_name: 'sgc-commissary-receipt.jpg',
    mime_type: 'image/jpeg',
    processor: 'ocr',
    raw_data: 'STARGATE COMMAND COMMISSARY\nBlue Jell-O x4       $12.40\nCoffee (Black)        $3.50\nTOTAL                $15.90',
    status: 2,
    error: null,
    processed_at: '2026-01-15T10:35:00Z',
    created_by: FIXTURE_USERS.JACK_ONEIL,
    created_at: '2026-01-15T10:30:00Z',
    updated_at: '2026-01-15T10:35:00Z',
    deleted_at: null
  },
  {
    id: 'rcpt-2',
    file_path: 'receipts/2026/01/rcpt-2.pdf',
    file_name: 'cheyenne-mountain-supply-invoice.pdf',
    mime_type: 'application/pdf',
    processor: 'ai',
    raw_data: null,
    status: 0,
    error: null,
    processed_at: null,
    created_by: FIXTURE_USERS.SAMANTHA_CARTER,
    created_at: '2026-01-16T08:15:00Z',
    updated_at: null,
    deleted_at: null
  },
  {
    id: 'rcpt-3',
    file_path: 'receipts/2026/01/rcpt-3.png',
    file_name: 'chulak-market-receipt.png',
    mime_type: 'image/png',
    processor: 'ocr',
    raw_data: null,
    status: 3,
    error: 'OCR engine failed to detect readable text',
    processed_at: '2026-01-17T19:47:00Z',
    created_by: FIXTURE_USERS.TEALC,
    created_at: '2026-01-17T19:45:00Z',
    updated_at: '2026-01-17T19:47:00Z',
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

const setupUsersApi = async (page) => {
  const usersById = Object.fromEntries(
    Object.values(FIXTURE_USERS).map((fixtureUser) => [fixtureUser.id, fixtureUser])
  )
  const requests = []

  await page.route('**/v1/users/*', async (route) => {
    const url = new URL(route.request().url())
    const id = url.pathname.split('/').pop()
    requests.push({ method: route.request().method(), pathname: url.pathname, id })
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

  return {
    getRequests: () => requests
  }
}

const parseMultipartUpload = (rawBody = '') => {
  const fileMatch = rawBody.match(/name="file"; filename="([^"]+)"/)
  const contentTypeMatch = rawBody.match(/name="file"; filename="[^"]+"\r?\nContent-Type: ([^\r\n]+)/)
  const processorMatch = rawBody.match(/name="processor"\r?\n\r?\n([^\r\n-]+)/)

  return {
    fileName: fileMatch?.[1] || null,
    mimeType: contentTypeMatch?.[1]?.trim() || 'image/png',
    processor: processorMatch?.[1]?.trim() || 'ocr'
  }
}

const setupReceiptsApi = async (page, initialItems = INITIAL_RECEIPTS) => {
  let store = initialItems.map((item) => ({ ...item }))
  const requests = []
  const missingFileIds = new Set()
  const retryErrors = new Map()

  await page.route('**/v1/receipts**', async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    const method = request.method()
    const pathname = url.pathname

    const postDataBuffer = request.postDataBuffer()
    const rawBody = postDataBuffer ? postDataBuffer.toString('latin1') : ''

    requests.push({
      method,
      pathname,
      searchParams: Object.fromEntries(url.searchParams.entries()),
      contentType: request.headers()['content-type'] || '',
      multipart: method === 'POST' ? parseMultipartUpload(rawBody) : null
    })

    // Collection routes: /v1/receipts
    if (/\/v1\/receipts\/?$/.test(pathname)) {
      if (method === 'GET') {
        const search = (url.searchParams.get('search') || '').trim().toLowerCase()
        const sort = url.searchParams.get('sort')
        const order = url.searchParams.get('order') || 'asc'
        const pageNum = Number(url.searchParams.get('page') || 1)
        const limit = Number(url.searchParams.get('limit') || 25)

        let filtered = store.filter((receipt) => {
          if (!search) return true
          return receipt.file_name.toLowerCase().includes(search)
        })

        if (sort) {
          filtered = [...filtered].sort((a, b) => {
            const aVal = a[sort] ?? ''
            const bVal = b[sort] ?? ''
            if (typeof aVal === 'number' && typeof bVal === 'number') {
              return order === 'desc' ? bVal - aVal : aVal - bVal
            }
            return order === 'desc'
              ? String(bVal).localeCompare(String(aVal))
              : String(aVal).localeCompare(String(bVal))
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
        const parsed = parseMultipartUpload(rawBody)
        const ext = parsed.mimeType === 'application/pdf' ? '.pdf' : '.png'
        const id = `rcpt-${Date.now()}`
        const created = {
          id,
          file_path: `receipts/2026/02/${id}${ext}`,
          file_name: parsed.fileName || `${id}${ext}`,
          mime_type: parsed.mimeType,
          processor: parsed.processor,
          raw_data: null,
          status: 0,
          error: null,
          processed_at: null,
          created_by: FIXTURE_USERS.JACK_ONEIL,
          created_at: '2026-02-01T12:00:00Z',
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

    // Retry extraction route: /v1/receipts/:id/retry
    const retryMatch = pathname.match(/\/v1\/receipts\/([^/]+)\/retry$/)
    if (retryMatch && method === 'POST') {
      const id = retryMatch[1]
      const target = store.find((item) => item.id === id)

      if (retryErrors.has(id)) {
        const err = retryErrors.get(id)
        await route.fulfill({
          status: err.status || 422,
          contentType: 'application/json',
          body: JSON.stringify({ message: err.message })
        })
        return
      }

      if (!target) {
        await route.fulfill({
          status: 404,
          contentType: 'application/json',
          body: JSON.stringify({ message: 'receipt not found' })
        })
        return
      }

      if (target.status !== 3) {
        await route.fulfill({
          status: 422,
          contentType: 'application/json',
          body: JSON.stringify({ message: 'receipt is not in failed status' })
        })
        return
      }

      const processorParam = url.searchParams.get('processor')
      if (processorParam && !['ocr', 'ai'].includes(processorParam.toLowerCase())) {
        await route.fulfill({
          status: 422,
          contentType: 'application/json',
          body: JSON.stringify({ message: 'unsupported processor' })
        })
        return
      }

      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: target })
      })
      return
    }

    // File streaming route: /v1/receipts/:id/file
    const fileMatch = pathname.match(/\/v1\/receipts\/([^/]+)\/file$/)
    if (fileMatch && method === 'GET') {
      const id = fileMatch[1]
      const target = store.find((item) => item.id === id)
      if (!target || missingFileIds.has(id)) {
        await route.fulfill({
          status: 404,
          contentType: 'application/json',
          body: JSON.stringify({ message: 'receipt file not found' })
        })
        return
      }

      const isPdf = target.mime_type === 'application/pdf'
      const download = url.searchParams.get('download')
      const disposition =
        download === 'true' || download === '1'
          ? `attachment; filename=${target.file_name}`
          : `inline; filename=${target.file_name}`

      await route.fulfill({
        status: 200,
        contentType: isPdf ? 'application/pdf' : 'image/png',
        headers: {
          'Content-Disposition': disposition,
          'X-Content-Type-Options': 'nosniff',
          'Cache-Control': 'private, max-age=3600'
        },
        body: isPdf ? TINY_PDF_BUFFER : TINY_PNG_BUFFER
      })
      return
    }

    // Item routes: /v1/receipts/:id
    const idMatch = pathname.match(/\/v1\/receipts\/([^/]+)$/)
    if (idMatch) {
      const id = idMatch[1]
      const index = store.findIndex((item) => item.id === id)

      if (method === 'GET') {
        if (index === -1) {
          await route.fulfill({
            status: 404,
            contentType: 'application/json',
            body: JSON.stringify({ message: 'receipt not found' })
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

      if (method === 'DELETE') {
        if (index === -1) {
          await route.fulfill({
            status: 404,
            contentType: 'application/json',
            body: JSON.stringify({ message: 'receipt not found' })
          })
          return
        }
        const [removed] = store.splice(index, 1)
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ data: removed })
        })
        return
      }
    }

    await route.continue()
  })

  return {
    getStore: () => store,
    getRequests: () => requests,
    setFileMissing: (id, missing) => {
      if (missing) {
        missingFileIds.add(id)
      } else {
        missingFileIds.delete(id)
      }
    },
    setRetryError: (id, err) => {
      if (err) {
        retryErrors.set(id, err)
      } else {
        retryErrors.delete(id)
      }
    },
    updateReceipt: (id, patch) => {
      const target = store.find((item) => item.id === id)
      if (target) {
        Object.assign(target, patch)
      }
    }
  }
}

test.describe('Receipts List, Upload & Detail Flows', () => {
  test.beforeEach(async ({ page }) => {
    await authenticatePage(page)
  })

  test('should list receipts, search, sort, and handle empty search state', async ({ page }) => {
    await setupReceiptsApi(page)
    await page.goto('/receipts')

    await expect(page.getByRole('heading', { name: 'Receipts', level: 3 })).toBeVisible()
    await expect(page.getByText('3 receipts')).toBeVisible()
    await expect(
      page.locator('tbody a.fw-medium', { hasText: 'sgc-commissary-receipt.jpg' })
    ).toBeVisible()
    await expect(
      page.locator('tbody a.fw-medium', { hasText: 'cheyenne-mountain-supply-invoice.pdf' })
    ).toBeVisible()
    await expect(
      page.locator('tbody a.fw-medium', { hasText: 'chulak-market-receipt.png' })
    ).toBeVisible()

    // Status, processor badges, and hydrated author links are visible
    await expect(page.locator('tbody').getByText('Done')).toBeVisible()
    await expect(page.locator('tbody').getByText('Pending')).toBeVisible()
    await expect(page.locator('tbody').getByText('Failed')).toBeVisible()
    await expect(page.locator('tbody').getByText('AI', { exact: true })).toBeVisible()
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

    // Receipts nav item is active
    await expect(page.getByRole('link', { name: 'Receipts' })).toHaveAttribute(
      'aria-current',
      'page'
    )

    // Sort by File Name ascending, then descending
    const nameSortBtn = page.getByRole('button', { name: 'File Name' })
    await nameSortBtn.click()
    await expect(page.locator('tbody tr').first()).toContainText(
      'cheyenne-mountain-supply-invoice.pdf'
    )

    await nameSortBtn.click()
    await expect(page.locator('tbody tr').first()).toContainText('sgc-commissary-receipt.jpg')

    // Search for a specific receipt
    const searchInput = page.getByPlaceholder('Search...')
    await searchInput.fill('commissary')
    await expect(page.locator('tbody tr')).toHaveCount(1)
    await expect(
      page.locator('tbody a.fw-medium', { hasText: 'sgc-commissary-receipt.jpg' })
    ).toBeVisible()

    // Empty search state and clear search
    await searchInput.fill('abydos-missing')
    await expect(page.getByText('No receipts match "abydos-missing".')).toBeVisible()
    await page.getByRole('button', { name: 'Clear search' }).click()
    await expect(page.locator('tbody tr')).toHaveCount(3)
  })

  test('should validate upload form and upload an image receipt with AI processor', async ({
    page
  }) => {
    const apiMock = await setupReceiptsApi(page)
    await page.goto('/receipts')

    await page.getByRole('link', { name: 'Upload Receipt' }).click()
    await expect(page).toHaveURL(/\/receipts\/upload$/)
    await expect(page.getByRole('heading', { name: 'Upload Receipt', level: 3 })).toBeVisible()

    // Submit empty form to trigger validation
    await page.getByRole('button', { name: 'Upload Receipt' }).click()
    await expect(page.getByText('Please select a receipt image or PDF file.')).toBeVisible()

    const fileInput = page.locator('input[name="file"]')

    // Reject unsupported file type
    await fileInput.setInputFiles({
      name: 'mission-log.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('SGC mission notes')
    })
    await expect(page.getByText(/Unsupported file type/)).toBeVisible()

    // Select a valid PNG image
    await fileInput.setInputFiles({
      name: 'alpha-site-rations.png',
      mimeType: 'image/png',
      buffer: TINY_PNG_BUFFER
    })
    await expect(page.getByText('alpha-site-rations.png')).toBeVisible()
    await expect(page.locator('img[alt="Preview of alpha-site-rations.png"]')).toBeVisible()

    // Choose AI processor radio option
    await page.locator('label.form-selectgroup-item', { hasText: 'AI (Gemini)' }).click()
    await expect(page.getByRole('radio', { name: /AI \(Gemini\)/ })).toBeChecked()

    // Submit upload
    await page.getByRole('button', { name: 'Upload Receipt' }).click()
    await expect(page).toHaveURL(/\/receipts$/)
    await expect(
      page.getByText('Receipt "alpha-site-rations.png" uploaded and queued for processing.')
    ).toBeVisible()
    await expect(
      page.locator('tbody a.fw-medium', { hasText: 'alpha-site-rations.png' })
    ).toBeVisible()

    const postReq = apiMock.getRequests().find((r) => r.method === 'POST')
    expect(postReq).toBeTruthy()
    expect(postReq.contentType).toContain('multipart/form-data')
    expect(postReq.multipart.fileName).toBe('alpha-site-rations.png')
    expect(postReq.multipart.processor).toBe('ai')
  })

  test('should upload a PDF receipt with default OCR processor', async ({ page }) => {
    const apiMock = await setupReceiptsApi(page)
    await page.goto('/receipts/upload')

    const fileInput = page.locator('input[name="file"]')
    await fileInput.setInputFiles({
      name: 'prometheus-fuel-invoice.pdf',
      mimeType: 'application/pdf',
      buffer: TINY_PDF_BUFFER
    })

    await expect(page.getByText('prometheus-fuel-invoice.pdf')).toBeVisible()
    await expect(
      page.locator('.receipt-selected-file').getByText('PDF', { exact: true })
    ).toBeVisible()

    // OCR is selected by default
    await expect(page.getByLabel(/OCR \(Tesseract\)/)).toBeChecked()

    await page.getByRole('button', { name: 'Upload Receipt' }).click()
    await expect(page).toHaveURL(/\/receipts$/)
    await expect(
      page.locator('tbody a.fw-medium', { hasText: 'prometheus-fuel-invoice.pdf' })
    ).toBeVisible()

    const postReq = apiMock.getRequests().find((r) => r.method === 'POST')
    expect(postReq.multipart.fileName).toBe('prometheus-fuel-invoice.pdf')
    expect(postReq.multipart.processor).toBe('ocr')
  })

  test('should display receipt details, extracted text, author link, and refresh pending status', async ({
    page
  }) => {
    const apiMock = await setupReceiptsApi(page)
    const usersMock = await setupUsersApi(page)
    await page.goto('/receipts')

    // Open completed receipt details
    await page.getByRole('link', { name: 'View sgc-commissary-receipt.jpg' }).click()
    await expect(page).toHaveURL(/\/receipts\/rcpt-1$/)

    await expect(
      page.getByRole('heading', { name: 'sgc-commissary-receipt.jpg', level: 3 })
    ).toBeVisible()
    await expect(page.locator('.datagrid').getByText('Done')).toBeVisible()
    await expect(page.locator('.datagrid').getByText('OCR (Tesseract)')).toBeVisible()
    await expect(page.locator('.receipt-raw-data')).toContainText('STARGATE COMMAND COMMISSARY')
    await expect(page.locator('.receipt-raw-data')).toContainText('Blue Jell-O x4')

    // Author link renders directly from hydrated created_by without calling user service
    const authorLink = page.locator('.card-footer').getByRole('link', { name: "Jack O'Neil" })
    await expect(authorLink).toBeVisible()
    expect(usersMock.getRequests()).toHaveLength(0)

    await authorLink.click()
    await expect(page).toHaveURL(new RegExp(`/users/${FIXTURE_USERS.JACK_ONEIL.id}$`))

    // Open pending receipt and refresh after backend marks it Done
    await page.goto('/receipts/rcpt-2')
    await expect(page.getByText(/queued for processing/i)).toBeVisible()

    apiMock.updateReceipt('rcpt-2', {
      status: 2,
      raw_data: 'CHEYENNE MOUNTAIN SUPPLY\nNaquadah Generator Parts $4200.00',
      processed_at: '2026-01-16T08:16:30Z'
    })

    await page.getByRole('button', { name: 'Refresh' }).click()
    await expect(page.locator('.datagrid').getByText('Done')).toBeVisible()
    await expect(page.locator('.receipt-raw-data')).toContainText('Naquadah Generator Parts')
  })

  test('should display processing error alert on failed receipt', async ({ page }) => {
    await setupReceiptsApi(page)
    await setupUsersApi(page)
    await page.goto('/receipts/rcpt-3')

    await expect(page.locator('.datagrid').getByText('Failed')).toBeVisible()
    await expect(page.getByText('OCR engine failed to detect readable text')).toBeVisible()
    await expect(
      page.getByText('No extracted text is available because processing failed.')
    ).toBeVisible()
    await expect(page.getByRole('button', { name: 'Retry Extraction' })).toBeVisible()
  })

  test('should retry failed receipt extraction from detail page with processor override', async ({
    page
  }) => {
    const apiMock = await setupReceiptsApi(page)
    await setupUsersApi(page)

    // Non-failed receipts should not show Retry Extraction button
    await page.goto('/receipts/rcpt-1')
    await expect(page.locator('.datagrid').getByText('Done')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Retry Extraction' })).toHaveCount(0)

    await page.goto('/receipts/rcpt-2')
    await expect(page.locator('.datagrid').getByText('Pending')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Retry Extraction' })).toHaveCount(0)

    // Failed receipt allows retrying extraction
    await page.goto('/receipts/rcpt-3')
    await page.getByRole('button', { name: 'Retry Extraction' }).click()

    const dialog = page.locator('dialog.receipt-retry-dialog')
    await expect(dialog).toBeVisible()
    await expect(dialog).toContainText('chulak-market-receipt.png')
    await expect(dialog).toContainText('OCR engine failed to detect readable text')
    await expect(dialog.getByRole('radio', { name: /OCR \(Tesseract\)/ })).toBeChecked()

    // Cancel without calling retry endpoint
    await dialog.getByRole('button', { name: 'Cancel' }).click()
    await expect(dialog).not.toBeVisible()
    expect(
      apiMock.getRequests().filter((r) => r.pathname.endsWith('/v1/receipts/rcpt-3/retry'))
    ).toHaveLength(0)

    // Re-open, switch to AI processor, and submit retry
    await page.getByRole('button', { name: 'Retry Extraction' }).click()
    await expect(dialog).toBeVisible()
    await dialog.locator('label.form-selectgroup-item', { hasText: 'AI (Gemini)' }).click()
    await expect(dialog.getByRole('radio', { name: /AI \(Gemini\)/ })).toBeChecked()
    await dialog.getByRole('button', { name: 'Retry Extraction' }).click()

    await expect(dialog).not.toBeVisible()
    await expect(
      page.getByText('Extraction retry queued using AI (Gemini). Click Refresh to check progress.')
    ).toBeVisible()

    const retryReq = apiMock
      .getRequests()
      .find((r) => r.method === 'POST' && r.pathname.endsWith('/v1/receipts/rcpt-3/retry'))
    expect(retryReq).toBeTruthy()
    expect(retryReq.searchParams.processor).toBe('ai')

    // Simulate worker completion and verify Refresh updates the view
    apiMock.updateReceipt('rcpt-3', {
      status: 2,
      processor: 'ai',
      error: null,
      raw_data: 'CHULAK MARKET\nJaffa Spices x2       $18.00\nTOTAL                 $18.00',
      processed_at: '2026-01-17T19:50:00Z'
    })

    await page.getByRole('button', { name: 'Refresh' }).click()
    await expect(page.locator('.datagrid').getByText('Done')).toBeVisible()
    await expect(page.locator('.datagrid').getByText('AI (Gemini)')).toBeVisible()
    await expect(page.locator('.receipt-raw-data')).toContainText('Jaffa Spices x2')
    await expect(page.getByRole('button', { name: 'Retry Extraction' })).toHaveCount(0)
  })

  test('should retry failed receipt extraction from receipts list and handle retry errors', async ({
    page
  }) => {
    const apiMock = await setupReceiptsApi(page)
    await page.goto('/receipts')

    // Only failed receipt row has a Retry button
    await expect(
      page.getByRole('button', { name: 'Retry extraction for chulak-market-receipt.png' })
    ).toBeVisible()
    await expect(
      page.getByRole('button', { name: 'Retry extraction for sgc-commissary-receipt.jpg' })
    ).toHaveCount(0)
    await expect(
      page.getByRole('button', {
        name: 'Retry extraction for cheyenne-mountain-supply-invoice.pdf'
      })
    ).toHaveCount(0)

    // Retry with default OCR processor from list
    await page
      .getByRole('button', { name: 'Retry extraction for chulak-market-receipt.png' })
      .click()

    const dialog = page.locator('dialog.receipt-retry-dialog')
    await expect(dialog).toBeVisible()
    await expect(dialog.getByRole('radio', { name: /OCR \(Tesseract\)/ })).toBeChecked()
    await dialog.getByRole('button', { name: 'Retry Extraction' }).click()

    await expect(dialog).not.toBeVisible()
    await expect(
      page.getByText(
        'Extraction retry queued for "chulak-market-receipt.png" using OCR (Tesseract).'
      )
    ).toBeVisible()

    const retryReq = apiMock
      .getRequests()
      .find((r) => r.method === 'POST' && r.pathname.endsWith('/v1/receipts/rcpt-3/retry'))
    expect(retryReq).toBeTruthy()
    expect(retryReq.searchParams.processor).toBe('ocr')

    // Verify 422 error banner when backend rejects retry
    apiMock.setRetryError('rcpt-3', {
      status: 422,
      message: 'receipt is not in failed status'
    })
    await page
      .getByRole('button', { name: 'Retry extraction for chulak-market-receipt.png' })
      .click()
    await expect(dialog).toBeVisible()
    await dialog.getByRole('button', { name: 'Retry Extraction' }).click()

    await expect(dialog).not.toBeVisible()
    await expect(page.getByText('receipt is not in failed status')).toBeVisible()
  })

  test('should confirm before deleting a single receipt and delete from detail page', async ({
    page
  }) => {
    await setupReceiptsApi(page)
    await setupUsersApi(page)
    await page.goto('/receipts')

    // Cancel delete from list
    await page.getByRole('button', { name: 'Delete chulak-market-receipt.png' }).click()
    const dialog = page.locator('dialog[open]')
    await expect(dialog).toBeVisible()
    await expect(dialog).toContainText('chulak-market-receipt.png')
    await dialog.getByRole('button', { name: 'Cancel' }).click()
    await expect(dialog).not.toBeVisible()

    // Confirm delete from list
    await page.getByRole('button', { name: 'Delete chulak-market-receipt.png' }).click()
    await expect(dialog).toBeVisible()
    await dialog.getByRole('button', { name: 'Delete' }).click()

    await expect(
      page.getByText('Receipt "chulak-market-receipt.png" deleted successfully.')
    ).toBeVisible()
    await expect(page.locator('tbody tr')).toHaveCount(2)

    // Delete from detail page
    await page.goto('/receipts/rcpt-2')
    await page.getByRole('button', { name: 'Delete' }).click()
    await expect(dialog).toBeVisible()
    await dialog.getByRole('button', { name: 'Delete' }).click()

    await expect(page).toHaveURL(/\/receipts$/)
    await expect(
      page.getByText('Receipt "cheyenne-mountain-supply-invoice.pdf" deleted successfully.')
    ).toBeVisible()
    await expect(page.locator('tbody tr')).toHaveCount(1)
  })

  test('should support bulk selection, bulk deletion, and CSV/JSON export', async ({ page }) => {
    await setupReceiptsApi(page)
    await page.goto('/receipts')

    // Export CSV
    await page.getByRole('button', { name: 'Download' }).click()
    const [csvDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'CSV' }).click()
    ])
    expect(csvDownload.suggestedFilename()).toMatch(/^receipts-\d{4}-\d{2}-\d{2}\.csv$/)
    const csvStream = await csvDownload.createReadStream()
    const csvChunks = []
    for await (const chunk of csvStream) {
      csvChunks.push(chunk)
    }
    const csvContent = Buffer.concat(csvChunks).toString('utf8')
    expect(csvContent).toContain('sgc-commissary-receipt.jpg')
    expect(csvContent).toContain('OCR (Tesseract)')
    expect(csvContent).toContain('Done')
    expect(csvContent).toContain("Jack O'Neil")
    expect(csvContent).not.toContain('[object Object]')

    // Bulk select & delete
    await page.getByLabel('Select sgc-commissary-receipt.jpg').check()
    await page.getByLabel('Select cheyenne-mountain-supply-invoice.pdf').check()

    await expect(page.getByText('2 receipts selected')).toBeVisible()
    await page.getByRole('button', { name: 'Delete Selected' }).click()

    const dialog = page.locator('dialog[open]')
    await expect(dialog).toBeVisible()
    await expect(dialog).toContainText('2 selected receipts')
    await dialog.getByRole('button', { name: 'Delete' }).click()

    await expect(page.getByText('2 receipts deleted successfully.')).toBeVisible()
    await expect(page.locator('tbody tr')).toHaveCount(1)
  })

  test('should display original receipt image inline with full-size lightbox and download controls', async ({
    page
  }) => {
    const apiMock = await setupReceiptsApi(page)
    await page.goto('/receipts/rcpt-1')

    const previewSection = page.getByRole('region', { name: 'Original receipt file' })
    await expect(previewSection).toBeVisible()

    const previewImg = previewSection.locator('img.receipt-preview-img')
    await expect(previewImg).toBeVisible()
    await expect(previewImg).toHaveAttribute('src', /^blob:/)
    await expect(previewImg).toHaveAttribute('alt', 'sgc-commissary-receipt.jpg')

    await expect(previewSection.getByRole('link', { name: 'Open' })).toHaveAttribute('href', /^blob:/)
    await expect(previewSection.getByRole('link', { name: 'Download' })).toHaveAttribute(
      'download',
      'sgc-commissary-receipt.jpg'
    )

    // Open full-size native dialog lightbox
    await previewSection.getByRole('button', { name: 'Full Size' }).click()
    const lightbox = page.locator('dialog.receipt-lightbox[open]')
    await expect(lightbox).toBeVisible()
    await expect(
      lightbox.getByRole('heading', { name: 'sgc-commissary-receipt.jpg', level: 1 })
    ).toBeVisible()
    await expect(lightbox.locator('img.receipt-lightbox-img')).toBeVisible()

    // Close lightbox
    await lightbox.getByRole('button', { name: 'Close preview' }).click()
    await expect(lightbox).not.toBeVisible()

    const fileReq = apiMock
      .getRequests()
      .find((r) => r.method === 'GET' && r.pathname.endsWith('/v1/receipts/rcpt-1/file'))
    expect(fileReq).toBeTruthy()
  })

  test('should display original PDF receipt inline via iframe with open and download controls', async ({
    page
  }) => {
    await setupReceiptsApi(page)
    await page.goto('/receipts/rcpt-2')

    const previewSection = page.getByRole('region', { name: 'Original receipt file' })
    const pdfFrame = previewSection.locator('iframe.receipt-pdf-frame')
    await expect(pdfFrame).toBeVisible()
    await expect(pdfFrame).toHaveAttribute('src', /^blob:/)
    await expect(pdfFrame).toHaveAttribute(
      'title',
      'PDF preview of cheyenne-mountain-supply-invoice.pdf'
    )

    await expect(previewSection.getByRole('link', { name: 'Open' })).toHaveAttribute('href', /^blob:/)
    await expect(previewSection.getByRole('link', { name: 'Download' })).toHaveAttribute(
      'download',
      'cheyenne-mountain-supply-invoice.pdf'
    )
    await expect(previewSection.getByRole('button', { name: 'Full Size' })).toHaveCount(0)
  })

  test('should show file error with reload button when receipt file is missing in storage', async ({
    page
  }) => {
    const apiMock = await setupReceiptsApi(page)
    apiMock.setFileMissing('rcpt-1', true)

    await page.goto('/receipts/rcpt-1')

    const previewSection = page.getByRole('region', { name: 'Original receipt file' })
    await expect(previewSection.getByText('receipt file not found')).toBeVisible()
    // Extracted text remains accessible even when file stream fails
    await expect(page.locator('.receipt-raw-data')).toContainText('STARGATE COMMAND COMMISSARY')

    apiMock.setFileMissing('rcpt-1', false)
    await previewSection.getByRole('button', { name: 'Reload File' }).click()
    await expect(previewSection.locator('img.receipt-preview-img')).toBeVisible()
  })
})
