import { test } from 'node:test'
import assert from 'node:assert/strict'
import { completionUrl, readConfig } from '../../supabase/functions/_shared/ai/config.js'

export const validEnv = { AI_BASE_URL: 'https://provider.example/v1', AI_MODEL: 'test-model', AI_API_KEY: 'unit-test-secret' }

test('URL contract appends endpoint once and never adds an extra version', () => {
  for (const base of ['https://provider.example/v1', 'https://provider.example/v1/', 'https://provider.example/v1/chat/completions/']) {
    assert.equal(completionUrl(base), 'https://provider.example/v1/chat/completions')
  }
  assert.equal(completionUrl('https://provider.example/api/v2'), 'https://provider.example/api/v2/chat/completions')
  assert.equal(completionUrl('https://provider.example'), 'https://provider.example/chat/completions')
  for (const base of ['http://provider.example/v1', 'ftp://provider.example', 'https://user:secret@provider.example', 'https://provider.example/v1?key=secret', 'https://provider.example/v1#fragment', 'https://provider.example/v1/v1', 'https://provider.example/v1/chat/completions/chat/completions', undefined]) {
    assert.throws(() => completionUrl(base), { code: 'CONFIGURATION' })
  }
})

test('configuration validates all required settings and bounded options', () => {
  const config = readConfig(validEnv)
  assert.equal(config.timeoutMs, 60000)
  assert.equal(config.maxTokens, 4000)
  assert.equal(config.maxRetries, 2)
  assert.equal(config.temperature, 0.4)
  for (const name of ['AI_BASE_URL', 'AI_MODEL', 'AI_API_KEY']) assert.throws(() => readConfig({ ...validEnv, [name]: '' }), { code: 'CONFIGURATION' })
  for (const [name, value] of [['AI_TIMEOUT_MS', '-1'], ['AI_MAX_RETRIES', '20'], ['AI_MAX_TOKENS', 'Infinity'], ['AI_DEFAULT_TEMPERATURE', 'NaN'], ['AI_MAX_RETRIES', '1.5'], ['AI_ENABLED', 'yes']]) {
    assert.throws(() => readConfig({ ...validEnv, [name]: value }), { code: 'CONFIGURATION' })
  }
  assert.throws(() => readConfig({ ...validEnv, AI_ENABLED: 'false' }), { code: 'DISABLED' })
  assert.equal(readConfig((key) => validEnv[key]).model, 'test-model')
})
