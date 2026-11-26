import { test, expect } from '@playwright/test'

const userId = '22222222-2222-4222-8222-222222222222'
const remoteId = '11111111-1111-4111-8111-111111111111'
const base = { totalDays: 1, activities: [{ id: 'ubud-0:activity:0', day: 1, order: 1, destinationId: 'ubud-sawah', description: 'Kunjungan budaya. Jelajah kawasan', suggestedVisitMinutes: 60 }] }
const change = { type: 'update', activityId: base.activities[0].id, reason: 'Kurangi durasi kegiatan', patch: { suggestedVisitMinutes: 30 } }

function isIgnorableExternalConsoleError(message) {
  const url = message.location().url || ''
  const text = message.text() || ''
  if (/Maps Demo Key limit reached/i.test(text)) return true
  if (
    (url.includes('routes.googleapis.com') || url.includes('router.project-osrm.org')) &&
    /status of (403|429)/i.test(text)
  ) {
    return true
  }
  return false
}

async function setup(page, responder) {
  const errors = []
  let commits = 0
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => { if (message.type() === 'error' && !isIgnorableExternalConsoleError(message)) errors.push(`${message.text()} ${message.location().url}`) })
  await page.addInitScript(({ userId }) => {
    const user = { id: userId, email: 'unit@example.test', user_metadata: {}, app_metadata: {}, aud: 'authenticated', created_at: '2026-01-01T00:00:00Z' }
    const expires = Math.floor(Date.now() / 1000) + 3600
    const token = `${btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))}.${btoa(JSON.stringify({ sub: userId, exp: expires, aud: 'authenticated' }))}.mock-signature`
    const session = { user, access_token: token, refresh_token: 'mock-refresh', expires_at: expires, expires_in: 3600, token_type: 'bearer' }
    localStorage.setItem('nusatrip-auth-token', JSON.stringify(session))
    sessionStorage.setItem('nusatrip:test-session', JSON.stringify(session))
    localStorage.setItem('nusatrip-ai:trips', JSON.stringify([{
      id: 'itinerary-ui-test', userId, title: 'Rencana Ubud', startDate: '2026-12-01', endDate: '2026-12-01', totalDays: 1,
      prefs: { origin: 'Jakarta', travellers: 1, budget: 2000000, interests: ['budaya'] }, revisions: [],
      costs: { total: 270000, perPerson: 270000, transport: 170000, stayAndActivities: 100000 },
      stops: [{ id: 'ubud-0', destinationId: 'ubud-sawah', name: 'Ubud dan Terasering Tegallalang', province: 'Bali', area: 'Gianyar', startDay: 1, endDay: 1, travelIn: { hours: 2, mode: 'Darat' }, lodging: 'Belum dipilih', cost: 100000, activities: [{ day: 1, title: 'Kunjungan budaya', detail: 'Jelajah kawasan' }] }],
    }]))
  }, { userId })
  await page.route('**/rest/v1/trips*', async (route) => {
    const method = route.request().method()
    if (method === 'PATCH') commits += 1
    await route.fulfill({ json: method === 'GET' ? (route.request().url().includes('select=id%2Cstops') ? { id: remoteId, total_days: 1, stops: [{ id: 'ubud-0', destinationId: 'ubud-sawah', startDay: 1, activities: [{ day: 1, title: 'Kunjungan budaya', detail: 'Jelajah kawasan' }] }], updated_at: '2026-11-18T00:00:00Z' } : []) : { id: remoteId, updated_at: '2026-11-18T00:00:00Z' } })
  })
  await page.route('**/functions/v1/ai', responder)
  await page.goto('/itinerary/itinerary-ui-test')
  await expect(page.getByRole('heading', { name: 'Rencana Ubud' })).toBeVisible({ timeout: 15000 })
  const panel = page.locator('section').filter({ has: page.getByRole('heading', { name: 'Ubah dengan bahasa sehari-hari' }) })
  return { panel, errors, commits: () => commits }
}

function proposal() {
  return { summary: 'Lebih santai', changes: [change], tripId: remoteId, baseUpdatedAt: '2026-11-18T00:00:00Z', base,
    proposed: { ...base, activities: [{ ...base.activities[0], suggestedVisitMinutes: 30 }] }, requiresConfirmation: true }
}

test('MOCKED AI UI: loading, review, cancel, keyboard submit and explicit apply', async ({ page }) => {
  let release
  let calls = 0
  const { panel, errors, commits } = await setup(page, async (route) => {
    calls += 1
    const payload = route.request().postDataJSON()
    expect(payload.feature).toBe('modifyItinerary')
    expect(payload.tripId).toBe(remoteId)
    if (calls === 1) await new Promise((resolve) => { release = resolve })
    await route.fulfill({ json: { ok: true, data: proposal() } })
  })
  await panel.getByRole('button', { name: 'Buat ritmenya lebih santai' }).click()
  await expect(panel.getByRole('button', { name: 'Menghitung usulan...' })).toBeDisabled()
  await expect.poll(() => typeof release).toBe('function')
  expect(commits()).toBe(0)
  release()
  await expect(panel.getByText('Kurangi durasi kegiatan')).toBeVisible()
  await panel.getByRole('button', { name: 'Batalkan', exact: true }).click()
  await expect(panel.getByRole('button', { name: 'Terapkan', exact: true })).toHaveCount(0)
  expect(commits()).toBe(0)
  await panel.getByRole('textbox', { name: 'Permintaan perubahan' }).fill('Buat kegiatan pertama lebih singkat')
  await panel.getByRole('button', { name: 'Usulkan perubahan' }).focus()
  await page.keyboard.press('Enter')
  await expect(panel.getByRole('button', { name: 'Terapkan', exact: true })).toBeVisible()
  await panel.getByRole('button', { name: 'Terapkan', exact: true }).click()
  await expect.poll(commits).toBe(1)
  await expect(page.getByText('Kegiatan yang diusulkan', { exact: false }).first()).toBeVisible()
  await expect(panel.getByRole('button', { name: 'Terapkan', exact: true })).toHaveCount(0)
  expect(errors).toEqual([])
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})

test('MOCKED AI UI: safe error then successful manual retry', async ({ page }) => {
  let calls = 0
  const { panel, errors } = await setup(page, async (route) => {
    calls += 1
    // HTTP 200 with an error envelope avoids an expected network-console error in this UI-only test.
    await route.fulfill({ json: calls === 1 ? { ok: false, error: { code: 'TIMEOUT', message: 'provider secret should never render', retryable: true } } : { ok: true, data: proposal() } })
  })
  await panel.getByRole('button', { name: 'Buat ritmenya lebih santai' }).click()
  await expect(panel.getByText('Layanan AI melewati batas waktu. Coba lagi.')).toBeVisible()
  await expect(page.getByText('provider secret should never render')).toHaveCount(0)
  await panel.getByRole('button', { name: 'Usulkan perubahan' }).click()
  await expect(panel.getByRole('button', { name: 'Terapkan', exact: true })).toBeVisible()
  expect(errors).toEqual([])
})

test('MOCKED AI UI: empty proposal is not a fake success', async ({ page }) => {
  const { panel, errors, commits } = await setup(page, (route) => route.fulfill({ json: { ok: true, data: { ...proposal(), changes: [] } } }))
  await panel.getByRole('button', { name: 'Buat ritmenya lebih santai' }).click()
  await expect(panel.getByText(/Tidak ada perubahan aman/)).toBeVisible()
  await expect(panel.getByRole('button', { name: 'Terapkan', exact: true })).toHaveCount(0)
  expect(commits()).toBe(0)
  expect(errors).toEqual([])
})

test('MOCKED AI UI: stale saved version prevents apply', async ({ page }) => {
  const { panel } = await setup(page, (route) => route.fulfill({ json: { ok: true, data: proposal() } }))
  await page.route('**/rest/v1/trips*', async (route) => {
    if (route.request().method() === 'PATCH') return route.fulfill({ json: null })
    return route.fulfill({ json: { id: remoteId, updated_at: '2026-11-18T00:00:00Z' } })
  })
  await panel.getByRole('button', { name: 'Buat ritmenya lebih santai' }).click()
  await panel.getByRole('button', { name: 'Terapkan', exact: true }).click()
  await expect(panel.getByText(/Perjalanan berubah atau tidak dapat disimpan/)).toBeVisible()
  await expect(page.getByText('Kunjungan budaya', { exact: false }).first()).toBeVisible()
})
