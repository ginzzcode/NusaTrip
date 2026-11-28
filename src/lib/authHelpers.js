import { SITE_URL } from './config.js'

const DEFAULT_RETURN_TO = '/rencana'

function isSameOriginUrl(candidateUrl, baseOrigin) {
  try {
    const trustedOriginUrl = new URL(baseOrigin)
    if (trustedOriginUrl.origin === 'null') return false

    if (typeof globalThis !== 'undefined' && 'Origin' in globalThis) {
      return globalThis.Origin.from(candidateUrl).isSameOrigin(globalThis.Origin.from(trustedOriginUrl))
    }

    return candidateUrl.origin !== 'null' && candidateUrl.origin === trustedOriginUrl.origin
  } catch {
    return false
  }
}

function hasControlChars(str) {
  for (let i = 0; i < str.length; i += 1) {
    const code = str.charCodeAt(i)
    if (code <= 31 || code === 127) return true
  }
  return false
}

/**
 * Validasi target redirect agar selalu same-origin terhadap aplikasi
 * dan tidak menimbulkan open-redirect maupun loop ke /login atau /auth/callback.
 */
export function sanitizeReturnTo(rawTarget, fallback = DEFAULT_RETURN_TO, baseOrigin) {
  const origin = baseOrigin || (typeof window !== 'undefined' ? window.location.origin : SITE_URL)
  if (typeof rawTarget !== 'string') return fallback

  const trimmed = rawTarget.trim()
  if (!trimmed || trimmed.startsWith('//') || trimmed.includes('\\') || hasControlChars(trimmed)) {
    return fallback
  }

  try {
    const parsed = new URL(trimmed, origin)
    if (!isSameOriginUrl(parsed, origin)) return fallback
    if (parsed.pathname === '/auth/callback' || parsed.pathname === '/login') {
      return fallback
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`
  } catch {
    return fallback
  }
}

/**
 * Ambil parameter OAuth (error, error_code, error_description, code, access_token)
 * dari query string maupun fragment hash callback.
 */
export function extractOAuthCallbackParams(search = '', hash = '') {
  const searchParams = new URLSearchParams(search.startsWith('?') ? search : `?${search}`)
  const cleanHash = hash.startsWith('#') ? hash.slice(1) : hash
  const hashParams = new URLSearchParams(cleanHash)

  const pick = (key) => searchParams.get(key) || hashParams.get(key) || ''

  return {
    code: pick('code'),
    accessToken: pick('access_token'),
    error: pick('error'),
    errorCode: pick('error_code'),
    errorDescription: pick('error_description'),
  }
}

/**
 * Terjemahkan galat OAuth Google/Supabase ke pesan Bahasa Indonesia yang jelas.
 */
export function formatGoogleAuthError(input) {
  if (!input) return ''

  const errorCode = typeof input === 'string'
    ? ''
    : String(input.errorCode || input.code || input.error || '').toLowerCase()
  const rawMessage = typeof input === 'string'
    ? input
    : String(input.errorDescription || input.message || input.error_description || input.msg || '')
  const normalized = `${errorCode} ${rawMessage}`.toLowerCase()

  if (!normalized.trim()) {
    return 'Gagal masuk dengan akun Google. Silakan coba beberapa saat lagi.'
  }

  if (normalized.includes('access_denied') || normalized.includes('cancelled') || normalized.includes('canceled')) {
    return 'Proses masuk dengan Google dibatalkan. Anda dapat mencoba lagi atau masuk menggunakan email.'
  }

  if (normalized.includes('provider is not enabled') || normalized.includes('unsupported provider') || normalized.includes('validation_failed')) {
    return 'Login dengan Google belum diaktifkan pada proyek Supabase (Authentication > Providers > Google).'
  }

  if (normalized.includes('redirect_uri_mismatch') || normalized.includes('redirect') || normalized.includes('not allowed')) {
    return 'URL redirect callback belum terdaftar di Supabase Authentication > URL Configuration atau Google Cloud Console.'
  }

  if (
    normalized.includes('flow_state') ||
    normalized.includes('code verifier') ||
    normalized.includes('pkce') ||
    normalized.includes('bad_oauth_state') ||
    normalized.includes('oauth state')
  ) {
    return 'Sesi verifikasi Google telah kedaluwarsa atau dibuka pada tab berbeda. Silakan ulangi masuk dengan Google.'
  }

  if (normalized.includes('signup_disabled') || normalized.includes('signups not allowed')) {
    return 'Pendaftaran akun baru sedang dinonaktifkan pada server autentikasi.'
  }

  return rawMessage || 'Gagal masuk dengan akun Google. Silakan coba lagi.'
}

/**
 * Validasi URL avatar pengguna OAuth agar hanya menerima HTTPS aman.
 */
export function safeAvatarUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return ''
  try {
    const parsed = new URL(rawUrl.trim())
    return parsed.protocol === 'https:' ? parsed.toString() : ''
  } catch {
    return ''
  }
}

/**
 * Periksa apakah sesi user memiliki penanda peran admin.
 * Penegakan keamanan sebenarnya tetap dijalankan server-side di Edge Function `admin`.
 */
export function isAdminUser(user) {
  if (!user) return false
  const appRole = String(user.app_metadata?.role || '').toLowerCase()
  const userRole = String(user.user_metadata?.role || '').toLowerCase()
  return appRole === 'admin' || userRole === 'admin' || user.email === 'admin@nusatrip.ai'
}
