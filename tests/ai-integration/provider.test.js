import { test } from 'node:test'
import assert from 'node:assert/strict'

const base = process.env.VITE_SUPABASE_URL
const key = process.env.VITE_SUPABASE_ANON_KEY
const token = process.env.AI_TEST_ACCESS_TOKEN
const enabled = process.env.RUN_AI_INTEGRATION === 'true'

test('REAL deployed Edge Function: verified session -> provider health -> Indonesian chat', { skip: !enabled }, async () => {
  assert.ok(base && key && token, 'Set Supabase URL, public key and an expiring AI_TEST_ACCESS_TOKEN for a real test user')
  const call = async (payload) => {
    const response = await fetch(`${base.replace(/\/+$/, '')}/functions/v1/ai`, { method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: key, Authorization: `Bearer ${token}` }, body: JSON.stringify(payload) })
    const result = await response.json()
    assert.equal(response.status, 200, `Safe endpoint status: ${response.status}, code: ${result.error?.code || 'none'}`)
    assert.equal(result.ok, true)
    return result.data
  }
  const health = await call({ feature: 'health' })
  assert.equal(health.health, 'healthy')
  assert.equal(health.providerReachable, true)
  const chat = await call({ feature: 'chat', text: 'Saya dari Jakarta, ingin liburan budaya di Ubud selama 2 hari untuk 2 orang. Bantu jelaskan langkah perencanaan tanpa mengarang harga.' })
  assert.equal(typeof chat.reply, 'string')
  assert.ok(chat.reply.length > 0)
  assert.ok(Array.isArray(chat.actions))
})
