import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createAIClient, retryDelay } from '../../supabase/functions/_shared/ai/client.js'

const config = { url: 'https://provider.example/v1/chat/completions', apiKey: 'secret', model: 'mock-model', maxRetries: 2, maxTokens: 4000, temperature: 0.4, timeoutMs: 60000 }
const messages = [{ role: 'user', content: 'Test' }]
const ok = (content = 'OK') => Response.json({ choices: [{ message: { content }, finish_reason: 'stop' }] })

test('central client sends configured OpenAI-compatible contract', async () => {
  const client = createAIClient(config, { fetchImpl: async (url, options) => {
    assert.equal(url, config.url)
    assert.equal(options.headers.Authorization, 'Bearer secret')
    assert.equal(options.redirect, 'error')
    assert.deepEqual(JSON.parse(options.body), { model: 'other-model', messages, stream: false, temperature: 0.7, max_tokens: 20, response_format: { type: 'json_object' } })
    return ok('{"reply":"Halo"}')
  } })
  assert.equal(await client.complete({ messages, model: 'other-model', temperature: 0.7, maxTokens: 20, json: true }), '{"reply":"Halo"}')
})

test('unsupported optional parameters are removed individually and remembered', async () => {
  let calls = 0
  const client = createAIClient(config, { fetchImpl: async (_, options) => {
    calls += 1
    const body = JSON.parse(options.body)
    for (const key of ['temperature', 'max_tokens', 'response_format']) {
      if (Object.hasOwn(body, key)) return Response.json({ error: { param: key, message: `Unsupported parameter: ${key}` } }, { status: 400 })
    }
    return ok()
  } })
  await client.complete({ messages, json: true })
  assert.equal(calls, 4)
  await client.complete({ messages, json: true })
  assert.equal(calls, 5)
})

test('Nemotron requests disable thinking and negotiate an unsupported template option', async () => {
  const bodies = []
  const client = createAIClient({ ...config, model: 'nemotron-3.5-lightning' }, { fetchImpl: async (_, options) => {
    const body = JSON.parse(options.body)
    bodies.push(body)
    if (body.chat_template_kwargs) return Response.json({ error: { param: 'chat_template_kwargs', message: 'Unsupported parameter' } }, { status: 400 })
    return ok()
  } })
  await client.complete({ messages })
  await client.complete({ messages })
  assert.deepEqual(bodies[0].chat_template_kwargs, { enable_thinking: false })
  assert.equal(Object.hasOwn(bodies[1], 'chat_template_kwargs'), false)
  assert.equal(Object.hasOwn(bodies[2], 'chat_template_kwargs'), false)
  assert.equal(bodies[1].max_tokens, config.maxTokens)
})

test('permanent failures are safe and never retried', async () => {
  for (const [status, code] of [[400, 'PROVIDER_BAD_REQUEST'], [401, 'PROVIDER_AUTH'], [403, 'PROVIDER_AUTH'], [404, 'PROVIDER_NOT_FOUND']]) {
    let calls = 0
    const client = createAIClient(config, { fetchImpl: async () => { calls += 1; return new Response('private provider details and secret', { status }) } })
    await assert.rejects(client.complete({ messages }), (error) => error.code === code && !error.message.includes('secret'))
    assert.equal(calls, 1)
  }
})

test('429 respects Retry-After and temporary failures use bounded exponential backoff', async () => {
  const delays = []
  let calls = 0
  const client = createAIClient(config, { sleep: async (ms) => delays.push(ms), fetchImpl: async () => {
    calls += 1
    if (calls === 1) return new Response('', { status: 429, headers: { 'Retry-After': '2' } })
    if (calls === 2) return new Response('', { status: 503 })
    return ok()
  } })
  assert.equal(await client.complete({ messages }), 'OK')
  assert.deepEqual(delays, [2000, 1000])
  assert.equal(retryDelay(new Date(10000).toUTCString(), 0), 10000)
  assert.equal(retryDelay('bogus'), null)
})

test('long Retry-After is returned, not shortened', async () => {
  let slept = false
  const client = createAIClient(config, { sleep: async () => { slept = true }, fetchImpl: async () => new Response('', { status: 429, headers: { 'Retry-After': '600' } }) })
  await assert.rejects(client.complete({ messages }), { code: 'RATE_LIMIT', retryAfter: 600000 })
  assert.equal(slept, false)
})

test('network failures stop at retry budget', async () => {
  let calls = 0
  const client = createAIClient(config, { sleep: async () => {}, fetchImpl: async () => { calls += 1; throw new TypeError('private network details') } })
  await assert.rejects(client.complete({ messages }), { code: 'NETWORK' })
  assert.equal(calls, 3)
})

test('timeout aborts actual fetch signal', async () => {
  const client = createAIClient({ ...config, maxRetries: 0, timeoutMs: 15 }, { fetchImpl: (_, { signal }) => new Promise((_, reject) => signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')))) })
  await assert.rejects(client.complete({ messages }), { code: 'TIMEOUT' })
})

test('malformed envelopes, empty output, oversized output and token truncation fail safely', async () => {
  for (const [response, code] of [
    [new Response('not json'), 'INVALID_OUTPUT'], [ok(''), 'EMPTY_RESPONSE'],
    [Response.json({ choices: [{ message: { content: '{}' }, finish_reason: 'length' }] }), 'INVALID_OUTPUT'],
    [new Response('x'.repeat(262145)), 'INVALID_OUTPUT'],
  ]) {
    const client = createAIClient(config, { fetchImpl: async () => response })
    await assert.rejects(client.complete({ messages }), { code })
  }
})
