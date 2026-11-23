import { test, expect } from '@playwright/test'

const userId = '22222222-2222-4222-8222-222222222222'
const unknown = { value: null, status: 'unknown' }
const preferences = Object.fromEntries(['destination', 'origin', 'dates', 'duration', 'budget', 'budgetType', 'travellers', 'companions', 'interests', 'transport', 'travelStyle', 'accommodation'].map((key) => [key, unknown]))
Object.assign(preferences, { origin: { value: 'Jakarta', status: 'known' }, duration: { value: 2, status: 'known' }, budget: { value: 6000000, status: 'known' }, budgetType: { value: 'total', status: 'known' }, travellers: { value: 2, status: 'known' }, interests: { value: ['budaya'], status: 'known' } })

async function setup(page) {
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    const expectedFailure = message.location().url.includes('/functions/v1/ai') && /status of (503|504)/.test(message.text())
    if (message.type() === 'error' && !expectedFailure) errors.push(`${message.text()} ${message.location().url}`)
  })
  await page.addInitScript(({ userId }) => {
    const user = { id: userId, email: 'planning@example.test', user_metadata: {}, app_metadata: {}, aud: 'authenticated', created_at: '2026-01-01T00:00:00Z' }
    const exp = Math.floor(Date.now() / 1000) + 3600
    const token = `${btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))}.${btoa(JSON.stringify({ sub: userId, exp, aud: 'authenticated' }))}.mock`
    const session = { user, access_token: token, refresh_token: 'mock', expires_at: exp, expires_in: 3600, token_type: 'bearer' }
    localStorage.setItem('nusatrip-auth-token', JSON.stringify(session))
    sessionStorage.setItem('nusatrip:test-session', JSON.stringify(session))
    if (!localStorage.getItem('nusatrip-ai:last-builder')) localStorage.setItem('nusatrip-ai:last-builder', JSON.stringify({ origin: 'Jakarta', days: 2, travellers: 2, budget: 6000000, transport: 'sewa', interests: ['budaya'] }))
  }, { userId })
  return errors
}

test('MOCKED planning: extraction loading, safe retry and preserve user edits', async ({ page }) => {
  const errors = await setup(page)
  let calls = 0
  let release
  await page.route('**/functions/v1/ai', async (route) => {
    calls++
    expect(route.request().postDataJSON().feature).toBe('extractPreferences')
    if (calls === 1) return route.fulfill({ status: 504, json: { ok: false, error: { code: 'TIMEOUT', message: 'SECRET' } } })
    await new Promise((resolve) => { release = resolve })
    await route.fulfill({ json: { ok: true, data: preferences } })
  })
  await page.goto('/rencana?prompt=Rencana%20budaya%20dua%20hari')
  await expect(page.getByText('Layanan AI melewati batas waktu.', { exact: false })).toBeVisible()
  await expect(page.getByText('SECRET')).toHaveCount(0)
  await page.getByRole('button', { name: 'Baca ulang dengan AI' }).click()
  await expect(page.getByRole('status')).toContainText('membaca preferensi')
  await page.getByRole('button', { name: 'Bandung', exact: true }).click()
  await expect.poll(() => typeof release).toBe('function')
  release()
  await expect(page.getByText('Preferensi dari AI siap ditinjau.', { exact: false })).toBeVisible()
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('nusatrip-ai:last-builder')).origin)).toBe('Bandung')
  expect(errors).toEqual([])
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})

test('MOCKED planning: recommendation retry, selection, generation, save and reload', async ({ page }, testInfo) => {
  test.setTimeout(90000)
  await page.setViewportSize(testInfo.project.name === 'mobile' ? { width: 390, height: 844 } : { width: 1440, height: 900 })
  const errors = await setup(page)
  let calls = 0
  let record
  await page.route('**/rest/v1/trips*', async (route) => {
    if (route.request().method() === 'POST') {
      record = route.request().postDataJSON()
      return route.fulfill({ json: { id: record.id } })
    }
    await route.fulfill({ json: record ? { ...record, created_at: '2026-11-18T00:00:00Z' } : null })
  })
  await page.route('**/functions/v1/ai', async (route) => {
    const payload = route.request().postDataJSON()
    if (payload.feature === 'recommendDestinations') {
      calls++
      if (calls === 1) return route.fulfill({ status: 503, json: { ok: false, error: { code: 'NETWORK' } } })
      return route.fulfill({ json: { ok: true, data: { recommendations: [{ destinationId: 'ubud-sawah', rank: 1, explanation: 'Budaya dan suasana alam sesuai minat Anda.' }] } } })
    }
    expect(payload.feature).toBe('generateItinerary')
    expect(payload.totalDays).toBe(2)
    await route.fulfill({ json: { ok: true, data: { totalDays: 2, activities: [1, 2].map((day) => ({ id: `a${day}`, day, order: 1, destinationId: 'ubud-sawah', description: `Kegiatan nyata dari respons AI hari ${day}`, suggestedVisitMinutes: 60 })) } } })
  })
  await page.goto('/rekomendasi')
  await page.getByRole('button', { name: 'Coba rekomendasi lagi' }).click()
  await expect(page.getByText('Budaya dan suasana alam sesuai minat Anda.')).toBeVisible()
  await page.getByRole('button', { name: 'Pilih rekomendasi teratas' }).focus()
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.screenshot({ path: testInfo.outputPath('recommendations-review.png'), fullPage: true })
  const styles = await page.getByText('Budaya dan suasana alam sesuai minat Anda.').evaluate((element) => {
    const style = getComputedStyle(element)
    return { color: style.color, font: style.fontFamily, size: style.fontSize, background: getComputedStyle(element.closest('li').parentElement.closest('li')).backgroundColor }
  })
  await testInfo.attach('computed-styles', { body: JSON.stringify(styles), contentType: 'application/json' })
  console.log(`${testInfo.project.name} recommendation styles: ${JSON.stringify(styles)}`)
  await page.keyboard.press('Enter')
  await expect(page.getByRole('button', { name: 'Dipilih', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Susun itinerary', exact: true }).click()
  await expect(page).toHaveURL(/\/itinerary\/[0-9a-f-]{36}$/)
  await expect(page.getByText('Kegiatan nyata dari respons AI hari 1')).toBeVisible()
  expect(record.planning_metadata.source).toBe('ai')
  expect(record.planning_metadata.prefs.travellers).toBe(2)
  await page.evaluate(() => localStorage.removeItem('nusatrip-ai:trips'))
  await page.reload()
  await expect(page.getByText('Kegiatan nyata dari respons AI hari 2')).toBeVisible()
  expect(errors).toEqual([])
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})

test('MOCKED planning: adaptive onboarding reads real API preferences', async ({ page }) => {
  const errors = await setup(page)
  await page.route('**/functions/v1/ai', (route) => {
    expect(route.request().postDataJSON().feature).toBe('extractPreferences')
    return route.fulfill({ json: { ok: true, data: { ...preferences, destination: { value: 'Ubud, Bali', status: 'known' } } } })
  })
  await page.goto('/onboarding?prompt=Jakarta%20ke%20Ubud%20dua%20hari')
  await expect(page.getByText('Preferensi dari AI siap ditinjau.', { exact: false })).toBeVisible()
  const saved = await page.evaluate(() => JSON.parse(sessionStorage.getItem('nusatrip:onboarding-prefs')))
  expect(saved.destination.value).toBe('ubud-sawah')
  expect(saved.origin.value).toBe('Jakarta')
  expect(saved.duration.value).toBe(2)
  expect(saved.budget.basis).toBe('total')
  expect(errors).toEqual([])
})

test('MOCKED planning: adapters retain specific destination and explicit budget basis', async ({ page }) => {
  await setup(page)
  await page.goto('/rencana')
  const result = await page.evaluate(async () => {
    const { destinationForText, extractedPlanningPatch, planningPreferences } = await import('/src/services/aiPlanningAdapter.js')
    const prefs = planningPreferences({ origin: 'Jakarta', days: 3, budget: 6000000, travellers: 2, interests: ['budaya'] })
    const partial = { ...prefs, budget: { value: 500000, status: 'known' }, budgetType: { value: 'per_person_per_day', status: 'known' }, transport: { value: 'berjalan kaki', status: 'known' } }
    return { destination: destinationForText('Ubud, Bali')?.id, plainDestination: destinationForText('Ubud')?.id, patch: extractedPlanningPatch(partial), unknownBudget: extractedPlanningPatch({ ...partial, budgetType: { value: null, status: 'unknown' } }).budget }
  })
  expect(result.destination).toBe('ubud-sawah')
  expect(result.plainDestination).toBe('ubud-sawah')
  expect(result.patch.budget).toBe(3000000)
  expect(result.patch.transport).toBeUndefined()
  expect(result.unknownBudget).toBeUndefined()
})

test('MOCKED planning: empty recommendations never generate fake results', async ({ page }) => {
  await setup(page)
  await page.route('**/functions/v1/ai', (route) => route.fulfill({ json: { ok: true, data: { recommendations: [] } } }))
  await page.goto('/rekomendasi')
  await expect(page.getByRole('heading', { name: 'Belum ada destinasi yang sesuai' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Susun itinerary' })).toBeDisabled()
})
