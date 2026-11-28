import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  extractOAuthCallbackParams,
  formatGoogleAuthError,
  safeAvatarUrl,
  sanitizeReturnTo,
} from '../../src/lib/authHelpers.js'
import { getCanonicalUrl, PRIMARY_DOMAIN, SITE_URL } from '../../src/lib/config.js'

test('sanitizeReturnTo enforces same-origin paths and blocks open redirects or callback loops', () => {
  const origin = 'https://nusatrip.example.com'

  assert.equal(sanitizeReturnTo('/rencana?prompt=Bali%203%20hari', '/rencana', origin), '/rencana?prompt=Bali%203%20hari')
  assert.equal(sanitizeReturnTo('/onboarding?prompt=Ubud#step-1', '/rencana', origin), '/onboarding?prompt=Ubud#step-1')
  assert.equal(sanitizeReturnTo('https://nusatrip.example.com/perjalanan', '/rencana', origin), '/perjalanan')

  assert.equal(sanitizeReturnTo('https://evil.com/phishing', '/rencana', origin), '/rencana')
  assert.equal(sanitizeReturnTo('//evil.com/phishing', '/rencana', origin), '/rencana')
  assert.equal(sanitizeReturnTo('/\\evil.com', '/rencana', origin), '/rencana')
  assert.equal(sanitizeReturnTo('javascript:alert(1)', '/rencana', origin), '/rencana')
  assert.equal(sanitizeReturnTo('/rencana\r\nX-Test: 1', '/rencana', origin), '/rencana')
  assert.equal(sanitizeReturnTo('/auth/callback?code=abc', '/rencana', origin), '/rencana')
  assert.equal(sanitizeReturnTo('/login?returnTo=/rencana', '/rencana', origin), '/rencana')
  assert.equal(sanitizeReturnTo('', '/onboarding', origin), '/onboarding')
})

test('extractOAuthCallbackParams reads PKCE codes, implicit fragments, and OAuth errors consistently', () => {
  const pkce = extractOAuthCallbackParams('?code=pkce-auth-code-123', '')
  assert.equal(pkce.code, 'pkce-auth-code-123')
  assert.equal(pkce.error, '')

  const queryErr = extractOAuthCallbackParams('?error=access_denied&error_description=User+cancelled+login', '')
  assert.equal(queryErr.error, 'access_denied')
  assert.equal(queryErr.errorDescription, 'User cancelled login')

  const hashErr = extractOAuthCallbackParams('', '#error=server_error&error_code=bad_oauth_state&error_description=Invalid+OAuth+state')
  assert.equal(hashErr.error, 'server_error')
  assert.equal(hashErr.errorCode, 'bad_oauth_state')
  assert.equal(hashErr.errorDescription, 'Invalid OAuth state')
})

test('formatGoogleAuthError returns helpful Indonesian messages for Google/Supabase failure modes', () => {
  assert.match(formatGoogleAuthError({ error: 'access_denied' }), /dibatalkan/i)
  assert.match(formatGoogleAuthError(new Error('Unsupported provider: provider is not enabled')), /belum diaktifkan/i)
  assert.match(formatGoogleAuthError(new Error('Error: redirect_uri_mismatch')), /belum terdaftar/i)
  assert.match(formatGoogleAuthError({ errorCode: 'bad_oauth_state' }), /kedaluwarsa|tab berbeda/i)
})

test('safeAvatarUrl permits only HTTPS avatar URLs', () => {
  assert.equal(
    safeAvatarUrl('https://lh3.googleusercontent.com/a/ACg8ocK123=s96-c'),
    'https://lh3.googleusercontent.com/a/ACg8ocK123=s96-c'
  )
  assert.equal(safeAvatarUrl('http://lh3.googleusercontent.com/a/123'), '')
  assert.equal(safeAvatarUrl('javascript:alert(1)'), '')
  assert.equal(safeAvatarUrl('data:image/png;base64,AAAA'), '')
  assert.equal(safeAvatarUrl(null), '')
})

test('production domain config and canonical URL helpers support nusatrip.my.id and www.nusatrip.my.id', () => {
  assert.equal(PRIMARY_DOMAIN, 'www.nusatrip.my.id')
  assert.equal(SITE_URL, 'https://www.nusatrip.my.id')
  assert.equal(getCanonicalUrl('/'), 'https://www.nusatrip.my.id/')
  assert.equal(getCanonicalUrl('/jelajah'), 'https://www.nusatrip.my.id/jelajah')

  assert.equal(
    sanitizeReturnTo('https://www.nusatrip.my.id/rencana?destinasi=ubud-sawah', '/rencana', 'https://www.nusatrip.my.id'),
    '/rencana?destinasi=ubud-sawah',
  )
  assert.equal(
    sanitizeReturnTo('https://nusatrip.my.id/perjalanan', '/rencana', 'https://nusatrip.my.id'),
    '/perjalanan',
  )
  assert.equal(sanitizeReturnTo('/tentang-kami', '/rencana'), '/tentang-kami')

  const originalWindow = globalThis.window
  try {
    globalThis.window = { location: { hostname: 'nusatrip.my.id', origin: 'https://nusatrip.my.id' } }
    assert.equal(getCanonicalUrl('/tentang-kami'), 'https://nusatrip.my.id/tentang-kami')

    globalThis.window = { location: { hostname: 'nusa-trip.vercel.app', origin: 'https://nusa-trip.vercel.app' } }
    assert.equal(getCanonicalUrl('/jelajah'), 'https://www.nusatrip.my.id/jelajah')
  } finally {
    if (originalWindow === undefined) delete globalThis.window
    else globalThis.window = originalWindow
  }
})
