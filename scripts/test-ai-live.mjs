import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import assert from 'node:assert/strict'

// Admin credentials stay in this process, never in files or browser storage.
assert.equal(process.env.RUN_AI_LIVE, 'true', 'Set RUN_AI_LIVE=true explicitly: creates temporary accounts and incurs provider cost')
const base = process.env.VITE_SUPABASE_URL
const publicKey = process.env.VITE_SUPABASE_ANON_KEY
const projectRef = new URL(base).hostname.split('.')[0]
assert.match(projectRef, /^[a-z]{20}$/)
const keys = JSON.parse(execFileSync(process.env.ComSpec || 'cmd.exe', ['/d', '/s', '/c', `npx --yes supabase projects api-keys --project-ref ${projectRef} --reveal --output json`], { encoding: 'utf8' }))
const adminKey = keys.find((key) => key.name === 'service_role')?.api_key
assert.ok(adminKey && base && publicKey, 'Linked project credentials required')
const users = []
const admin = async (path, method, body) => {
  const response = await fetch(`${base}/auth/v1/admin/${path}`, { method, headers: { apikey: adminKey, Authorization: `Bearer ${adminKey}`, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined })
  assert.ok(response.ok, `Admin fixture request failed: ${response.status}`)
  return response.status === 204 ? null : response.json()
}
try {
  const email = `ai-test-${randomUUID()}@example.test`
  const password = `${randomUUID()}aA1!`
  const user = await admin('users', 'POST', { email, password, email_confirm: true, user_metadata: { full_name: 'Temporary AI integration test' } })
  users.push(user.id)
  const login = await fetch(`${base}/auth/v1/token?grant_type=password`, { method: 'POST', headers: { apikey: publicKey, 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) })
  assert.equal(login.status, 200, 'Test account login failed')
  const session = await login.json()
  const headers = { apikey: publicKey, Authorization: `Bearer ${session.access_token}`, 'Content-Type': 'application/json' }
  const quotaResponse = await fetch(`${base}/rest/v1/rpc/consume_ai_quota`, { method: 'POST', headers, body: '{}' })
  if (!quotaResponse.ok) {
    const failure = await quotaResponse.json()
    console.log('Quota database diagnostic:', failure.code, failure.message)
    throw new Error('Quota RPC failed before provider call')
  }
  const call = async (payload) => {
    const response = await fetch(`${base}/functions/v1/ai`, { method: 'POST', headers, body: JSON.stringify(payload) })
    const result = await response.json()
    assert.equal(response.status, 200, `AI ${payload.feature}: HTTP ${response.status}, safe code ${result.error?.code}`)
    assert.equal(result.ok, true)
    return result.data
  }
  const health = await call({ feature: 'health' })
  console.log('Provider health:', JSON.stringify(health))
  assert.equal(health.health, 'healthy')
  if (process.env.AI_BROWSER_ONLY !== 'true') {
  const preferences = await call({ feature: 'extractPreferences', text: 'Saya berangkat dari Jakarta ke Ubud, Bali selama 2 hari, 2 orang bersama pasangan, anggaran total 6 juta rupiah. Minat budaya dan alam, transport mobil sewa.' })
  assert.equal(preferences.origin.value, 'Jakarta')
  assert.equal(preferences.duration.value, 2)
  assert.equal(preferences.travellers.value, 2)
  console.log('PASS real preference extraction')
  const generatedQ = await call({ feature: 'generateQuestions', text: 'Honeymoon santai 4 hari di Ubud Bali dari Jakarta bersama pasangan' })
  assert.ok(typeof generatedQ.promptSummary === 'string' && generatedQ.promptSummary.length > 0)
  assert.ok(Array.isArray(generatedQ.questions) && generatedQ.questions.length > 0)
  assert.ok(generatedQ.questions.every((q) => q.targetField !== 'destination' && q.targetField !== 'origin' && q.targetField !== 'duration'))
  console.log('PASS real prompt-aligned question generation')
  const recommendations = await call({ feature: 'recommendDestinations', preferences, promptContext: 'Honeymoon santai di Ubud Bali' })
  assert.ok(recommendations.recommendations.length)
  console.log('PASS real recommendations')
  const plan = await call({ feature: 'generateItinerary', totalDays: 2, destinationIds: ['ubud-sawah'], preferences })
  assert.equal(plan.totalDays, 2)
  assert.ok(plan.activities.length >= 2)
  console.log('PASS real itinerary generation')
  const tripId = randomUUID()
  const insert = await fetch(`${base}/rest/v1/trips`, { method: 'POST', headers: { ...headers, Prefer: 'return=representation' }, body: JSON.stringify({ id: tripId, user_id: user.id, title: 'Temporary AI integration test', total_days: 2, ai_plan: { totalDays: plan.totalDays, activities: plan.activities } }) })
  assert.equal(insert.status, 201, 'Owned trip insert failed')
  const [trip] = await insert.json()
  const proposal = await call({ feature: 'modifyItinerary', tripId, instruction: 'Ubah deskripsi kegiatan pertama saja agar lebih santai. Jangan ubah urutan, hari, atau kegiatan lain.' })
  assert.equal(proposal.requiresConfirmation, true)
  assert.ok(proposal.changes.length)
  const read = await fetch(`${base}/rest/v1/trips?id=eq.${tripId}&select=ai_plan,updated_at`, { headers })
  const [unchanged] = await read.json()
  assert.deepEqual(unchanged.ai_plan, trip.ai_plan)
  assert.equal(unchanged.updated_at, trip.updated_at)
  console.log('PASS real modification proposal without writes')
  const chat = await call({ feature: 'chat', text: 'Jelaskan langkah berikutnya untuk rencana budaya di Ubud, tanpa harga atau jadwal yang belum diverifikasi.' })
  assert.ok(chat.reply.length)
  console.log('PASS real Indonesian chat')
  const anonymous = await fetch(`${base}/functions/v1/ai`, { method: 'POST', headers: { apikey: publicKey, 'Content-Type': 'application/json' }, body: JSON.stringify({ feature: 'health' }) })
  assert.equal(anonymous.status, 401)
  console.log('PASS anonymous access rejected')
  }
  if (process.env.RUN_AI_BROWSER === 'true') {
    const { chromium } = await import('@playwright/test')
    const browser = await chromium.launch()
    try {
      const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
      const errors = []
      page.on('pageerror', (error) => errors.push(error.message))
      await page.addInitScript(({ session }) => {
        localStorage.setItem('nusatrip-auth-token', JSON.stringify(session))
        localStorage.setItem('nusatrip-ai:last-builder', JSON.stringify({ origin: 'Jakarta', destinationId: 'ubud-sawah', days: 2, travellers: 2, budget: 6000000, transport: 'sewa', interests: ['budaya', 'alam'] }))
      }, { session })
      await page.goto('http://localhost:5182/rekomendasi')
      const select = page.getByRole('button', { name: 'Pilih 3 Teratas' })
      await select.waitFor({ state: 'visible' })
      await page.waitForFunction(() => [...document.querySelectorAll('button')].some((b) => b.textContent.trim() === 'Pilih 3 Teratas' && !b.disabled), null, { timeout: 150000 })
      await select.click()
      const generate = page.getByRole('button', { name: /Susun Itinerary/i }).first()
      await generate.waitFor({ state: 'visible' })
      await page.waitForFunction(() => [...document.querySelectorAll('button')].some((b) => /Susun Itinerary/i.test(b.textContent) && !b.disabled), null, { timeout: 30000 })
      await generate.click()
      await page.waitForURL(/\/itinerary\/[0-9a-f-]{36}$/, { timeout: 150000 })
      const itineraryPage = page.locator('[data-page-name="ItineraryDetailPage"]')
      await itineraryPage.locator('h1').waitFor({ state: 'visible', timeout: 150000 })
      const title = await itineraryPage.locator('h1').textContent()
      const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('nusatrip-ai:trips') || '[]'))
      const tripId = new URL(page.url()).pathname.split('/').pop()
      const record = saved.find((item) => item.id === tripId)
      assert.ok(record, 'Saved itinerary was not cached')
      assert.equal(record.source, 'ai', 'Browser flow fell back to local itinerary instead of real AI')
      const activityTitle = record.stops?.flatMap((stop) => stop.activities || []).find((activity) => activity.title)?.title
      assert.ok(activityTitle, 'AI itinerary has no activity title')
      await page.evaluate(() => localStorage.removeItem('nusatrip-ai:trips'))
      await page.reload()
      const reloadedTitle = page.locator('[data-page-name="ItineraryDetailPage"] h1')
      await reloadedTitle.waitFor({ state: 'visible', timeout: 150000 })
      assert.equal((await reloadedTitle.textContent()).trim(), title.trim())
      await page.getByText(activityTitle, { exact: true }).first().waitFor()
      assert.equal(await page.getByText('Halaman tidak ditemukan', { exact: false }).count(), 0)
      assert.deepEqual(errors, [])
      console.log('PASS real browser recommendation, generation, cloud save and cloud-only reload')
    } finally { await browser.close() }
  }
} finally {
  for (const id of users) await admin(`users/${id}`, 'DELETE')
  console.log('Temporary test accounts and their owned data cleaned up')
}
