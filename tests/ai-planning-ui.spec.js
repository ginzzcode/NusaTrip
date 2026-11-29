import { test, expect } from '@playwright/test'

const userId = '22222222-2222-4222-8222-222222222222'
const unknown = { value: null, status: 'unknown' }
const preferences = Object.fromEntries(['destination', 'origin', 'dates', 'duration', 'budget', 'budgetType', 'travellers', 'companions', 'interests', 'transport', 'travelStyle', 'accommodation'].map((key) => [key, unknown]))
Object.assign(preferences, { origin: { value: 'Jakarta', status: 'known' }, duration: { value: 2, status: 'known' }, budget: { value: 6000000, status: 'known' }, budgetType: { value: 'total', status: 'known' }, travellers: { value: 2, status: 'known' }, interests: { value: ['budaya'], status: 'known' } })

const buildQuestionsResponse = (prefsOverride = {}, questionsOverride = null) => ({
  promptSummary: 'Rencana perjalanan budaya 2 hari yang disesuaikan dengan ceritamu.',
  detectedHighlights: ['Durasi: 2 hari', 'Minat: Budaya'],
  preferences: { ...preferences, ...prefsOverride },
  questions: questionsOverride ?? [
    {
      id: 'q-origin',
      targetField: 'origin',
      title: 'Dari kota mana Anda berangkat untuk rencana budaya 2 hari?',
      subtitle: 'Dibutuhkan untuk menghitung rute dan transportasi.',
      contextReason: 'Menyesuaikan titik awal perjalanan budaya.',
      inputType: 'origin',
      required: true,
      options: ['Jakarta', 'Bandung', 'Surabaya', 'Yogyakarta'].map((c) => ({ value: c, label: c })),
    },
  ],
})

async function setup(page) {
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    const url = message.location().url || ''
    const text = message.text() || ''
    const expectedFailure = url.includes('/functions/v1/ai') && /status of (503|504)/.test(text)
    const externalQuotaFailure =
      /Maps Demo Key limit reached/i.test(text) ||
      ((url.includes('routes.googleapis.com') || url.includes('router.project-osrm.org')) &&
        /status of (403|429)/i.test(text))
    if (message.type() === 'error' && !expectedFailure && !externalQuotaFailure) errors.push(`${text} ${url}`)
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

test('MOCKED planning: mandatory initial prompt gate, loading animation, and conversational AI chat', async ({ page }) => {
  const errors = await setup(page)
  let release
  let calls = 0
  await page.route('**/functions/v1/ai', async (route) => {
    calls += 1
    const payload = route.request().postDataJSON()
    expect(payload.feature).toBe('generateQuestions')
    if (calls === 1) {
      expect(payload.text).toContain('Honeymoon santai 4 hari di Ubud Bali dari Jakarta')
      await new Promise((resolve) => { release = resolve })
      return route.fulfill({
        json: {
          ok: true,
          data: buildQuestionsResponse(
            {
              destination: { value: 'Ubud, Bali', status: 'known' },
              origin: { value: 'Jakarta', status: 'known' },
              duration: { value: 4, status: 'known' },
              companions: { value: 'pasangan', status: 'known' },
              travellers: { value: 2, status: 'known' },
              interests: { value: ['budaya'], status: 'known' },
              travelStyle: { value: 'santai', status: 'known' },
              budget: { value: null, status: 'unknown' },
              budgetType: { value: null, status: 'unknown' },
            },
            [
              {
                id: 'q-honeymoon-budget',
                targetField: 'budget',
                title: 'Kisaran anggaran honeymoon santai 4 hari di Ubud?',
                subtitle: 'Membantu menyesuaikan pilihan vila privat dan kegiatan tenang berdua dari Jakarta.',
                contextReason: 'Disesuaikan untuk rencana honeymoon Ubud 4 hari.',
                inputType: 'budget',
                required: true,
                options: [
                  { value: '8000000', label: 'Rp 8 Juta', description: 'Nyaman untuk pasangan' },
                  { value: '15000000', label: 'Rp 15 Juta', description: 'Eksklusif di Ubud' },
                ],
              },
            ],
          ),
        },
      })
    }
    return route.fulfill({
      json: {
        ok: true,
        data: {
          ...buildQuestionsResponse({
            destination: { value: 'Ubud, Bali', status: 'known' },
            origin: { value: 'Jakarta', status: 'known' },
            duration: { value: 4, status: 'known' },
            companions: { value: 'pasangan', status: 'known' },
            travellers: { value: 2, status: 'known' },
            interests: { value: ['budaya'], status: 'known' },
            budget: { value: 8000000, status: 'known' },
            budgetType: { value: 'total', status: 'known' },
            transport: { value: 'pesawat', status: 'known' },
          }, []),
          assistantMessage: 'Mantap! Budget Rp 8 juta total dan pesawat dari Jakarta udah kecatat ya. Semua data udah lengkap nih!',
        },
      },
    })
  })

  await page.goto('/rencana')
  await expect(page.getByRole('heading', { name: 'Ceritakan rencana liburanmu terlebih dahulu' })).toBeVisible({ timeout: 15000 })
  await expect(page.getByRole('button', { name: 'Lihat rekomendasi' })).toHaveCount(0)

  // Validasi wajib isi prompt awal sebelum melanjutkan
  await page.getByRole('button', { name: 'Susun Pertanyaan & Rencana' }).click()
  await expect(page.getByText('Isi prompt rencana perjalananmu terlebih dahulu')).toBeVisible()

  await page.getByLabel(/Prompt rencana perjalanan/i).fill('Honeymoon santai 4 hari di Ubud Bali dari Jakarta')
  await page.getByRole('button', { name: 'Susun Pertanyaan & Rencana' }).click()

  // Animasi loading saat AI menyusun rencana
  await expect(page.getByText('Sedang membuat rencana sesuai ceritamu...')).toBeVisible()
  await expect(page.locator('progress.planning-spinner')).toBeVisible()
  await expect(page.locator('progress.planning-progress-bar')).toBeVisible()

  await expect.poll(() => typeof release).toBe('function')
  release()

  await expect(page.getByRole('log', { name: 'Percakapan perencanaan perjalanan' })).toBeVisible()
  await expect(page.getByText(/Asisten NusaTrip:/).first()).toBeVisible()
  await page.getByLabel('Balas pesan asisten AI').fill('Budgetnya 8 juta total, naik pesawat aja')
  await page.getByRole('button', { name: 'Kirim' }).click()
  await expect(page.getByRole('button', { name: 'Susun timeline lengkap' })).toBeVisible()
  expect(errors).toEqual([])
})

test('MOCKED planning: extraction loading, safe retry and preserve user chat replies', async ({ page }) => {
  const errors = await setup(page)
  let calls = 0
  let release
  await page.route('**/functions/v1/ai', async (route) => {
    calls++
    const body = route.request().postDataJSON()
    expect(body.feature).toBe('generateQuestions')
    if (calls === 1) return route.fulfill({ status: 504, json: { ok: false, error: { code: 'TIMEOUT', message: 'SECRET' } } })
    if (calls === 2) {
      await new Promise((resolve) => { release = resolve })
      return route.fulfill({ json: { ok: true, data: buildQuestionsResponse() } })
    }
    await route.fulfill({
      json: {
        ok: true,
        data: buildQuestionsResponse({
          origin: { value: 'Bandung', status: 'known' },
          destination: { value: 'Yogyakarta', status: 'known' },
        }),
      },
    })
  })
  await page.goto('/rencana?prompt=Rencana%20budaya%20dua%20hari')
  await expect(page.getByText('Layanan AI melewati batas waktu.', { exact: false })).toBeVisible()
  await expect(page.getByText('SECRET')).toHaveCount(0)
  await page.getByRole('button', { name: 'Baca ulang dengan AI' }).click()
  await expect(page.getByRole('status')).toContainText('membaca preferensi')
  await page.getByLabel('Balas pesan asisten AI').fill('Berangkat dari Bandung, tujuannya Yogyakarta')
  await page.getByRole('button', { name: 'Kirim' }).click()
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
  await page.getByRole('button', { name: 'Pilih 3 Teratas' }).focus()
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.screenshot({ path: testInfo.outputPath('recommendations-review.png'), fullPage: true })
  const styles = await page.getByText('Budaya dan suasana alam sesuai minat Anda.').evaluate((element) => {
    const style = getComputedStyle(element)
    const card = element.closest('article')
    return { color: style.color, font: style.fontFamily, size: style.fontSize, background: getComputedStyle(card).backgroundColor }
  })
  await testInfo.attach('computed-styles', { body: JSON.stringify(styles), contentType: 'application/json' })
  console.log(`${testInfo.project.name} recommendation styles: ${JSON.stringify(styles)}`)
  await page.keyboard.press('Enter')
  await expect(page.getByRole('button', { name: 'Dipilih', exact: true })).toBeVisible()
  await page.getByRole('button', { name: /Susun Itinerary/ }).click()
  await expect(page).toHaveURL(/\/itinerary\/[0-9a-f-]{36}$/)
  await expect(page.getByText('Kegiatan nyata dari respons AI hari 1').first()).toBeVisible()
  expect(record.planning_metadata.source).toBe('ai')
  expect(record.planning_metadata.prefs.travellers).toBe(2)
  await page.evaluate(() => localStorage.removeItem('nusatrip-ai:trips'))
  await page.reload()
  await expect(page.getByText('Kegiatan nyata dari respons AI hari 2').first()).toBeVisible()
  expect(errors).toEqual([])
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})

test('MOCKED planning: adaptive onboarding reads real API preferences', async ({ page }) => {
  const errors = await setup(page)
  await page.route('**/functions/v1/ai', (route) => {
    expect(route.request().postDataJSON().feature).toBe('generateQuestions')
    return route.fulfill({ json: { ok: true, data: buildQuestionsResponse({ destination: { value: 'Ubud, Bali', status: 'known' } }) } })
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
  await expect(page.getByRole('button', { name: /Susun Itinerary/ })).toBeDisabled()
})

test('MOCKED planning: direct timeline completion with chronological schedule, map overlay, and directions', async ({ page }) => {
  const errors = await setup(page)
  let savedRecord = null

  await page.route('**/rest/v1/trips*', async (route) => {
    if (route.request().method() === 'POST') {
      savedRecord = route.request().postDataJSON()
      return route.fulfill({ json: { id: savedRecord.id } })
    }
    await route.fulfill({ json: savedRecord ? { ...savedRecord, created_at: '2026-11-25T00:00:00Z' } : null })
  })

  await page.route('**/functions/v1/ai', async (route) => {
    const payload = route.request().postDataJSON()
    if (payload.feature === 'generateQuestions') {
      return route.fulfill({
        json: {
          ok: true,
          data: buildQuestionsResponse(
            {
              destination: { value: 'Ubud, Bali', status: 'known' },
              origin: { value: 'Jakarta', status: 'known' },
              duration: { value: 2, status: 'known' },
              budget: { value: 6000000, status: 'known' },
              budgetType: { value: 'total', status: 'known' },
              travellers: { value: 2, status: 'known' },
              companions: { value: 'pasangan', status: 'known' },
              transport: { value: 'sewa', status: 'known' },
              interests: { value: ['budaya'], status: 'known' },
            },
            [],
          ),
        },
      })
    }
    if (payload.feature === 'recommendDestinations') {
      return route.fulfill({
        json: {
          ok: true,
          data: { recommendations: [{ destinationId: 'ubud-sawah', rank: 1, explanation: 'Budaya tenang sesuai prompt.' }] },
        },
      })
    }
    expect(payload.feature).toBe('generateItinerary')
    return route.fulfill({
      json: {
        ok: true,
        data: {
          totalDays: 2,
          activities: [
            {
              id: 't1',
              day: 1,
              order: 1,
              destinationId: 'ubud-sawah',
              title: 'Sawah Tegallalang Pagi',
              startTime: '08:00',
              endTime: '10:30',
              timeSlot: 'pagi',
              placeQuery: 'Tegallalang, Gianyar',
              transportNote: 'Mobil sewa 25 menit',
              description: 'Berjalan di tepi sawah bertingkat saat suasana masih teduh.',
              suggestedVisitMinutes: 150,
            },
            {
              id: 't2',
              day: 2,
              order: 1,
              destinationId: 'ubud-sawah',
              title: 'Pasar Seni & Galeri Ubud',
              startTime: '09:00',
              endTime: '11:30',
              timeSlot: 'pagi',
              placeQuery: 'Pusat Ubud, Gianyar',
              transportNote: 'Jalan kaki santai',
              description: 'Menyusuri kerajinan lokal dan kopi pagi.',
              suggestedVisitMinutes: 150,
            },
          ],
        },
      },
    })
  })

  await page.goto('/rencana?prompt=Liburan%20budaya%202%20hari%20di%20Ubud%20dari%20Jakarta%20naik%20mobil%20sewa%20berdua%20budget%206%20juta')
  await expect(page.getByRole('button', { name: 'Susun timeline lengkap' })).toBeVisible({ timeout: 10000 })
  await page.getByRole('button', { name: 'Susun timeline lengkap' }).click()

  await expect(page).toHaveURL(/\/itinerary\/[0-9a-f-]{36}$/, { timeout: 15000 })
  await expect(page.getByText('Prosedur Keberangkatan & Tiket Online').first()).toBeVisible()
  await expect(page.getByText(/Harga tiket di internet:/i).first()).toBeVisible()
  await expect(page.getByText('Sawah Tegallalang Pagi').first()).toBeVisible()
  await expect(page.getByText('08:00 – 10:30').first()).toBeVisible()
  await expect(page.getByText(/Akses:/i).first()).toBeVisible()
  await expect(page.getByText(/Tiket & biaya:/i).first()).toBeVisible()
  await expect(page.getByRole('article', { name: 'Overlay detail titik terpilih' })).toBeVisible()
  await expect(page.getByRole('heading', { name: /Petunjuk jalan & segmen rute/ })).toBeVisible()
  await expect(page.getByRole('link', { name: /Buka rute lengkap di Google Maps/ })).toBeVisible()
  expect(errors).toEqual([])
})

test('MOCKED planning: inferred AI guesses are ignored and missing origin/destination are always asked before budget-matched itinerary', async ({ page }) => {
  const errors = await setup(page)
  await page.addInitScript(() => localStorage.removeItem('nusatrip-ai:last-builder'))

  await page.route('**/functions/v1/ai', async (route) => {
    const payload = route.request().postDataJSON()
    if (payload.feature === 'generateQuestions') {
      // Simulate an incomplete AI response that tries to "infer" Jakarta & Bali and omits origin/destination questions!
      return route.fulfill({
        json: {
          ok: true,
          data: {
            promptSummary: 'Rencana kuliner santai 2 hari.',
            detectedHighlights: ['Durasi: 2 hari'],
            preferences: {
              ...preferences,
              destination: { value: 'Bali', status: 'inferred' },
              origin: { value: 'Jakarta', status: 'inferred' },
              duration: { value: 2, status: 'known' },
              budget: { value: 4000000, status: 'known' },
              budgetType: { value: 'total', status: 'known' },
              travellers: { value: 2, status: 'known' },
              companions: { value: 'pasangan', status: 'known' },
              interests: { value: ['kuliner'], status: 'known' },
            },
            questions: [
              {
                id: 'q-style-ai',
                targetField: 'travelStyle',
                title: 'Ritme perjalanan seperti apa yang diinginkan?',
                subtitle: 'Sesuaikan kepadatan agenda.',
                inputType: 'single',
                required: false,
                options: [{ value: 'santai', label: 'Santai' }],
              },
            ],
          },
        },
      })
    }
    expect(payload.feature).toBe('generateItinerary')
    expect(payload.preferences.origin.value).toBe('Semarang')
    expect(payload.preferences.destination.value).toBe('Bandung')
    expect(payload.preferences.budget.value).toBe(4000000)
    return route.fulfill({
      json: {
        ok: true,
        data: {
          totalDays: 2,
          activities: [
            {
              id: 'b1',
              day: 1,
              order: 1,
              destinationId: payload.destinationIds[0],
              title: 'Sarapan Pasar Cihapit Bandung',
              startTime: '08:00',
              endTime: '10:30',
              timeSlot: 'pagi',
              placeQuery: 'Cihapit, Bandung',
              transportNote: 'Kendaraan sewa',
              description: 'Berburu kuliner pagi autentik di Bandung.',
              suggestedVisitMinutes: 120,
            },
            {
              id: 'b2',
              day: 2,
              order: 1,
              destinationId: payload.destinationIds[0],
              title: 'Sore Santai Jalan Braga',
              startTime: '15:00',
              endTime: '17:30',
              timeSlot: 'sore',
              placeQuery: 'Braga, Bandung',
              transportNote: 'Jalan kaki',
              description: 'Menyusuri arsitektur klasik dan kopi sore Bandung.',
              suggestedVisitMinutes: 120,
            },
          ],
        },
      },
    })
  })

  await page.route('**/rest/v1/trips*', async (route) => {
    if (route.request().method() === 'POST') {
      const rec = route.request().postDataJSON()
      return route.fulfill({ json: { id: rec.id } })
    }
    await route.fulfill({ json: null })
  })

  await page.goto('/rencana?prompt=Liburan%20kuliner%202%20hari%20berdua%20budget%204%20juta%20total')
  // Wait through loading animation into chat loop
  await expect(page.getByRole('log', { name: 'Percakapan perencanaan perjalanan' })).toBeVisible({ timeout: 10000 })
  // Injected AI guesses (Jakarta, Bali) were rejected so origin, destination, and transport remain incomplete
  await expect(page.getByText('Chat Adaptif · 4/7 data lengkap')).toBeVisible()

  // User replies naturally in chat with Semarang, Bandung, and sewa kendaraan
  await page.getByLabel('Balas pesan asisten AI').fill('Aku berangkat dari Semarang, tujuannya ke Bandung, naik mobil sewa ya')
  await page.getByRole('button', { name: 'Kirim' }).click()

  await expect(page.getByRole('button', { name: 'Susun timeline lengkap' })).toBeVisible({ timeout: 10000 })
  await page.getByRole('button', { name: 'Susun timeline lengkap' }).click()

  await expect(page).toHaveURL(/\/itinerary\/[0-9a-f-]{36}$/, { timeout: 15000 })
  await expect(page.getByRole('heading', { level: 1, name: 'Perjalanan ke Bandung' })).toBeVisible()
  await expect(page.getByText('berangkat dari Semarang')).toBeVisible()
  await expect(page.getByText('Rp 4.000.000').first()).toBeVisible()
  expect(errors).toEqual([])
})

test('MOCKED planning: multi-turn chat validates non-compliant replies casually and loops until complete', async ({ page }) => {
  const errors = await setup(page)
  await page.addInitScript(() => localStorage.removeItem('nusatrip-ai:last-builder'))
  let turn = 0

  await page.route('**/functions/v1/ai', async (route) => {
    const payload = route.request().postDataJSON()
    if (payload.feature === 'generateQuestions') {
      turn += 1
      if (turn === 1) {
        return route.fulfill({
          json: {
            ok: true,
            data: buildQuestionsResponse(
              {
                destination: { value: 'Bandung', status: 'known' },
                origin: { value: null, status: 'unknown' },
                duration: { value: null, status: 'unknown' },
                budget: { value: null, status: 'unknown' },
                budgetType: { value: null, status: 'unknown' },
                travellers: { value: null, status: 'unknown' },
                companions: { value: null, status: 'unknown' },
                interests: { value: null, status: 'unknown' },
                transport: { value: null, status: 'unknown' },
              },
              [],
            ),
          },
        })
      }
      if (turn === 2) {
        return route.fulfill({
          json: {
            ok: true,
            data: {
              ...buildQuestionsResponse(
                {
                  destination: { value: 'Bandung', status: 'known' },
                  origin: { value: 'Jakarta', status: 'known' },
                  duration: { value: null, status: 'unknown' },
                  budget: { value: null, status: 'unknown' },
                  budgetType: { value: null, status: 'unknown' },
                  travellers: { value: null, status: 'unknown' },
                  companions: { value: 'teman', status: 'known' },
                  interests: { value: ['kuliner'], status: 'known' },
                  transport: { value: null, status: 'unknown' },
                },
                [],
              ),
              assistantMessage: 'Oke siap, dari Jakarta bareng temen dan suka kuliner ya! Cuma 45 hari kepanjangan nih (maksimal 30 hari) dan budgetnya butuh patokan angka. Mau berapa hari, total berapa orang, budgetnya berapa, terus naik apa?',
            },
          },
        })
      }
      return route.fulfill({
        json: {
          ok: true,
          data: {
            ...buildQuestionsResponse(
              {
                destination: { value: 'Bandung', status: 'known' },
                origin: { value: 'Jakarta', status: 'known' },
                duration: { value: 3, status: 'known' },
                budget: { value: 6000000, status: 'known' },
                budgetType: { value: 'total', status: 'known' },
                travellers: { value: 4, status: 'known' },
                companions: { value: 'teman', status: 'known' },
                interests: { value: ['kuliner'], status: 'known' },
                transport: { value: 'kereta', status: 'known' },
              },
              [],
            ),
            assistantMessage: 'Mantap, semua data udah lengkap nih! Yuk langsung susun timelinenya!',
          },
        },
      })
    }
    return route.fulfill({ json: { ok: true, data: { recommendations: [] } } })
  })

  await page.goto('/rencana?prompt=Mau%20liburan%20ke%20Bandung')
  await expect(page.getByText('Chat Adaptif · 1/7 data lengkap')).toBeVisible({ timeout: 10000 })

  // Reply 1: invalid duration (45 hari), vague budget (murah aja), missing headcount
  await page.getByLabel('Balas pesan asisten AI').fill('dari Jakarta bareng temen, suka kuliner, 45 hari, budget murah aja')
  await page.getByRole('button', { name: 'Kirim' }).click()
  await expect(page.getByText(/maksimal 30 hari/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Susun timeline lengkap' })).toHaveCount(0)

  // Reply 2: user replies casually with valid criteria
  await page.getByLabel('Balas pesan asisten AI').fill('oh maaf, 3 hari aja berempat, budget 6jt total, naik kereta')
  await page.getByRole('button', { name: 'Kirim' }).click()

  await expect(page.getByText('Chat Adaptif · 7/7 data lengkap')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Susun timeline lengkap' })).toBeVisible()
  expect(errors).toEqual([])
})

test('MOCKED planning: AI-First understands non-keyword slang ("Kota Kembang", "mobil ortu") and designs complete custom plan', async ({ page }) => {
  const errors = await setup(page)
  await page.addInitScript(() => localStorage.removeItem('nusatrip-ai:last-builder'))

  await page.route('**/functions/v1/ai', async (route) => {
    const body = route.request().postDataJSON()
    if (body.feature === 'generateQuestions') {
      // AI interprets colloquial phrasing ("Kota Kembang", "mobil ortu") that frontend regex does not know
      return route.fulfill({
        json: {
          ok: true,
          data: buildQuestionsResponse(
            {
              destination: { value: 'Bandung', status: 'known' },
              origin: { value: 'Jakarta', status: 'known' },
              duration: { value: 2, status: 'known' },
              budget: { value: 3000000, status: 'known' },
              budgetType: { value: 'total', status: 'known' },
              travellers: { value: 3, status: 'known' },
              companions: { value: 'teman', status: 'known' },
              interests: { value: ['kuliner', 'alam'], status: 'known' },
              transport: { value: 'pribadi', status: 'known' },
            },
            [],
          ),
        },
      })
    }
    if (body.feature === 'recommendDestinations') {
      return route.fulfill({
        json: {
          ok: true,
          data: {
            recommendations: [
              {
                destinationId: 'custom-bandung',
                rank: 1,
                explanation: 'Cocok untuk wisata kuliner & alam 2 hari di Bandung pakai kendaraan pribadi.',
                isCustom: true,
                name: 'Bandung & Lembang',
                area: 'Bandung',
                province: 'Jawa Barat',
                category: 'kuliner',
                tagline: 'Kuliner Jalan Braga dan udara sejuk Lembang',
                daysIdeal: 2,
              },
            ],
          },
        },
      })
    }
    expect(body.feature).toBe('generateItinerary')
    expect(body.destinationIds).toEqual(['custom-bandung'])
    expect(body.destinationSpecs?.[0]?.name).toBe('Bandung & Lembang')
    expect(body.preferences.destination.value).toBe('Bandung')
    expect(body.preferences.transport.value).toBe('pribadi')
    return route.fulfill({
      json: {
        ok: true,
        data: {
          totalDays: 2,
          title: 'Wisata Kuliner & Alam Sekitar Bandung',
          planningSummary: 'Disusun oleh AI untuk 3 orang di Bandung dengan mobil pribadi tanpa biaya sewa.',
          transportAllocationNote: 'Kendaraan pribadi — alokasi bensin & tol',
          stops: [
            {
              destinationId: 'custom-bandung',
              name: 'Bandung & Lembang',
              area: 'Kota Bandung',
              province: 'Jawa Barat',
              startDay: 1,
              endDay: 2,
              lodging: 'Hotel butik area Dago, Bandung',
              travelInMode: 'Dari Jakarta via Tol Cipularang — kendaraan pribadi',
              travelInHours: 2.5,
              stayAndActivitiesBudgetShare: 2700000,
              transportBudgetShare: 300000,
            },
          ],
          activities: [
            {
              id: 'bdg-1',
              day: 1,
              order: 1,
              destinationId: 'custom-bandung',
              title: 'Sarapan Jalan Braga Bandung',
              startTime: '08:00',
              endTime: '10:30',
              timeSlot: 'pagi',
              placeQuery: 'Jalan Braga, Bandung',
              transportNote: 'Kendaraan pribadi via Tol Cipularang',
              description: 'Kuliner pagi dan jalan santai di kawasan heritage Bandung.',
              suggestedVisitMinutes: 150,
            },
            {
              id: 'bdg-2',
              day: 2,
              order: 1,
              destinationId: 'custom-bandung',
              title: 'Menikmati Alam Lembang',
              startTime: '09:00',
              endTime: '12:00',
              timeSlot: 'pagi',
              placeQuery: 'Lembang, Bandung',
              transportNote: 'Kendaraan pribadi (bensin & parkir)',
              description: 'Menyusuri udara sejuk dataran tinggi Lembang Bandung.',
              suggestedVisitMinutes: 180,
            },
          ],
        },
      },
    })
  })

  await page.route('**/rest/v1/trips*', async (route) => {
    if (route.request().method() === 'POST') {
      const rec = route.request().postDataJSON()
      return route.fulfill({ json: { id: rec.id } })
    }
    await route.fulfill({ json: null })
  })

  await page.goto(
    '/rencana?prompt=Dari%20Jakarta%20mau%20muter-muter%20Kota%20Kembang%202%20hari%20bertiga%20pake%20mobil%20ortu%20budget%203%20juta%20total%20suka%20makan%20dan%20alam',
  )
  await expect(page.getByText('Chat Adaptif · 7/7 data lengkap')).toBeVisible({ timeout: 10000 })
  await expect(page.getByText('Destinasi: Bandung', { exact: true })).toBeVisible()
  await expect(page.getByText('Transportasi: Kendaraan pribadi', { exact: true })).toBeVisible()

  // AI recommends Bandung & Lembang directly as a first-class destination card
  await page.getByRole('button', { name: /Dapatkan Rekomendasi Destinasi/i }).click()
  await expect(page).toHaveURL(/\/rekomendasi/)
  await expect(page.getByRole('heading', { name: 'Bandung & Lembang' })).toBeVisible({ timeout: 10000 })
  await page.getByRole('button', { name: 'Susun →' }).first().click()

  await expect(page).toHaveURL(/\/itinerary\/[0-9a-f-]{36}$/, { timeout: 15000 })
  await expect(page.getByRole('heading', { level: 1, name: 'Wisata Kuliner & Alam Sekitar Bandung' })).toBeVisible()
  await expect(page.getByText('Hotel butik area Dago, Bandung').first()).toBeVisible()
  await expect(page.getByText(/Kendaraan pribadi — alokasi bensin & tol/)).toBeVisible()
  await expect(page.getByText('Rp 300.000').first()).toBeVisible()
  await expect(page.getByText('Rp 2.700.000').first()).toBeVisible()
  expect(errors).toEqual([])
})

test('MOCKED planning: Susun timeline lengkap recovers gracefully when generateItinerary hits INVALID_OUTPUT', async ({ page }) => {
  const errors = await setup(page)
  let itineraryAttempts = 0

  await page.route('**/functions/v1/ai', async (route) => {
    const body = route.request().postDataJSON()
    if (body.feature === 'generateQuestions') {
      return route.fulfill({
        json: {
          ok: true,
          data: buildQuestionsResponse(
            {
              destination: { value: 'Bandung', status: 'known' },
              transport: { value: 'pribadi', status: 'known' },
              companions: { value: 'keluarga', status: 'known' },
            },
            [],
          ),
        },
      })
    }
    if (body.feature === 'generateItinerary') {
      itineraryAttempts += 1
      // Return HTTP 200 INVALID_OUTPUT envelope to simulate schema/format glitch without dead-ending user
      return route.fulfill({
        json: { ok: false, error: { code: 'INVALID_OUTPUT', retryable: false } },
      })
    }
    return route.fulfill({ json: { ok: true, data: { recommendations: [] } } })
  })

  await page.route('**/rest/v1/trips*', async (route) => {
    if (route.request().method() === 'POST') {
      const rec = route.request().postDataJSON()
      return route.fulfill({ json: { id: rec.id } })
    }
    await route.fulfill({ json: null })
  })

  await page.goto(
    '/rencana?prompt=Dari%20Jakarta%20ke%20Bandung%202%20hari%20bertiga%20naik%20mobil%20pribadi%20budget%204%20juta%20total%20suka%20budaya',
  )
  await expect(page.getByRole('button', { name: 'Susun timeline lengkap' })).toBeVisible({ timeout: 10000 })
  await page.getByRole('button', { name: 'Susun timeline lengkap' }).click()

  await expect(page).toHaveURL(/\/itinerary\/[a-z0-9-]+$/i, { timeout: 15000 })
  expect(itineraryAttempts).toBe(2)
  await expect(page.getByText('Jawaban AI tidak memenuhi format yang aman.')).toHaveCount(0)
  await expect(page.getByRole('heading', { level: 1, name: /Bandung/i })).toBeVisible()
  expect(errors).toEqual([])
})
