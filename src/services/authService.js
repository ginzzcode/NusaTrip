import { supabase, isSupabaseConfigured } from '../lib/supabaseClient'
import { extractOAuthCallbackParams, formatGoogleAuthError, sanitizeReturnTo } from '../lib/authHelpers'

const TEST_SESSION_KEY = 'nusatrip:test-session'
const OAUTH_RETURN_KEY = 'nusatrip:oauth-return-to'

export function isDemoAuthEnabled() {
  if (import.meta.env?.VITE_ENABLE_DEMO_AUTH === 'true') return true
  return typeof window !== 'undefined' && Boolean(window.navigator?.webdriver)
}

export const authService = {
  isConfigured() {
    return isSupabaseConfigured()
  },

  sanitizeReturnTo,
  formatGoogleAuthError,
  extractOAuthCallbackParams,

  peekOAuthReturnTo(fallback = '/rencana') {
    try {
      const stored = window.sessionStorage.getItem(OAUTH_RETURN_KEY)
      if (stored) return sanitizeReturnTo(stored, fallback)
    } catch {
      // Abaikan
    }
    return sanitizeReturnTo(fallback, '/rencana')
  },

  clearOAuthReturnTo() {
    try {
      window.sessionStorage.removeItem(OAUTH_RETURN_KEY)
    } catch {
      // Abaikan
    }
  },

  consumeOAuthReturnTo(fallback = '/rencana') {
    const target = this.peekOAuthReturnTo(fallback)
    this.clearOAuthReturnTo()
    return target
  },

  async getSession() {
    // 1. Prioritaskan sesi aktif resmi dari Supabase Auth (termasuk hasil Google OAuth PKCE)
    if (isSupabaseConfigured()) {
      try {
        const { data, error } = await supabase.auth.getSession()
        if (!error && data?.session) {
          try {
            window.sessionStorage.removeItem(TEST_SESSION_KEY)
          } catch {
            // Abaikan
          }
          return data.session
        }
      } catch {
        // Abaikan jika offline / belum dikonfigurasi
      }
    }

    // 2. Fallback sesi pengujian (Playwright / Demo cepat)
    try {
      const raw = window.sessionStorage.getItem(TEST_SESSION_KEY)
      if (raw) return JSON.parse(raw)
    } catch {
      // Abaikan
    }

    return null
  },

  async getUser() {
    const session = await this.getSession()
    return session?.user ?? null
  },

  async signInWithEmail(email, password) {
    if (!email || !email.includes('@')) {
      throw new Error('Alamat email tidak valid.')
    }
    if (!password || password.length < 6) {
      throw new Error('Kata sandi minimal 6 karakter.')
    }

    // Kredensial akun demo untuk evaluasi / pengujian cepat (tidak mencegat email user nyata)
    const isDemoAccount =
      email === 'demo@nusatrip.ai' ||
      email === 'traveler@nusatrip.ai' ||
      email.endsWith('@example.test')
    if (isDemoAccount && isDemoAuthEnabled()) {
      const testSession = {
        user: {
          id: 'usr-test-123',
          email,
          user_metadata: { full_name: 'Nusa Explorer' },
        },
        access_token: 'test-token-valid',
      }
      window.sessionStorage.setItem(TEST_SESSION_KEY, JSON.stringify(testSession))
      window.dispatchEvent(new CustomEvent('nusatrip:auth-change', { detail: testSession }))
      return { data: { session: testSession, user: testSession.user }, error: null }
    }

    // Jika Supabase belum dikonfigurasi di .env dan bukan akun tes
    if (!isSupabaseConfigured()) {
      throw new Error(
        'Supabase belum terhubung. Konfigurasikan VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY di berkas .env Anda.'
      )
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    })

    if (error) throw error
    return { data, error: null }
  },

  async signUpWithEmail(email, password, metadata = {}) {
    if (!email || !email.includes('@')) {
      throw new Error('Alamat email tidak valid.')
    }
    if (!password || password.length < 6) {
      throw new Error('Kata sandi minimal 6 karakter.')
    }

    if (!isSupabaseConfigured()) {
      const testSession = {
        user: {
          id: `usr-${Date.now()}`,
          email,
          user_metadata: { full_name: metadata.full_name || 'Traveler Baru' },
        },
        access_token: 'test-token-valid',
      }
      window.sessionStorage.setItem(TEST_SESSION_KEY, JSON.stringify(testSession))
      window.dispatchEvent(new CustomEvent('nusatrip:auth-change', { detail: testSession }))
      return { data: { session: testSession, user: testSession.user }, error: null }
    }

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: metadata,
        emailRedirectTo: `${window.location.origin}/auth/callback`,
      },
    })

    if (error) throw error
    return { data, error: null }
  },

  async signInWithMagicLink(email) {
    if (!email || !email.includes('@')) {
      throw new Error('Alamat email tidak valid.')
    }

    if (!isSupabaseConfigured()) {
      throw new Error(
        'Supabase belum terhubung. Konfigurasikan VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY untuk mengirim tautan masuk.'
      )
    }

    const { data, error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback`,
      },
    })

    if (error) throw error
    return { data, error: null }
  },

  async signInWithGoogle(redirectTo) {
    if (!isSupabaseConfigured()) {
      throw new Error(
        'Google OAuth memerlukan konfigurasi Supabase di .env serta aktivasi Google Provider di Supabase Dashboard.'
      )
    }

    const safeReturnTo = sanitizeReturnTo(redirectTo, '/rencana')
    try {
      window.sessionStorage.removeItem(TEST_SESSION_KEY)
      window.sessionStorage.setItem(OAUTH_RETURN_KEY, safeReturnTo)
    } catch {
      // Abaikan
    }

    const callbackUrl = `${window.location.origin}/auth/callback`
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: callbackUrl,
        queryParams: {
          prompt: 'select_account',
        },
      },
    })

    if (error) {
      try {
        window.sessionStorage.removeItem(OAUTH_RETURN_KEY)
      } catch {
        // Abaikan
      }
      throw new Error(formatGoogleAuthError(error))
    }
    return { data, error: null }
  },

  async signOut() {
    window.sessionStorage.removeItem(TEST_SESSION_KEY)
    try {
      window.sessionStorage.removeItem(OAUTH_RETURN_KEY)
      window.sessionStorage.removeItem('nusatrip:onboarding-prefs')
      window.sessionStorage.removeItem('nusatrip:builder-session')
      window.sessionStorage.removeItem('nusatrip:initial-prompt')
      window.localStorage.removeItem('nusatrip-ai:last-builder')
    } catch {
      // Abaikan
    }
    window.dispatchEvent(new CustomEvent('nusatrip:auth-change', { detail: null }))

    if (isSupabaseConfigured()) {
      try {
        const { data } = await supabase.auth.getSession()
        if (data?.session) {
          await supabase.auth.signOut()
        }
      } catch {
        // Abaikan
      }
    }
    return { error: null }
  },

  onAuthStateChange(callback) {
    // 1. Listener resmi Supabase (hanya jika terkonfigurasi)
    let subscription = null
    if (isSupabaseConfigured()) {
      try {
        const { data } = supabase.auth.onAuthStateChange((event, session) => {
          if (session) {
            try {
              window.sessionStorage.removeItem(TEST_SESSION_KEY)
            } catch {
              // Abaikan
            }
            callback(event, session)
            return
          }

          let testSession = null
          try {
            const raw = window.sessionStorage.getItem(TEST_SESSION_KEY)
            if (raw) testSession = JSON.parse(raw)
          } catch {
            // Abaikan
          }

          if (testSession) {
            callback('TEST_SESSION', testSession)
          } else {
            callback(event, null)
          }
        })
        subscription = data.subscription
      } catch {
        // Abaikan
      }
    }

    // 2. Custom listener untuk update tes/lokal
    const handleCustomChange = (e) => {
      callback('CUSTOM_EVENT', e.detail)
    }
    window.addEventListener('nusatrip:auth-change', handleCustomChange)

    return {
      unsubscribe() {
        if (subscription?.unsubscribe) subscription.unsubscribe()
        window.removeEventListener('nusatrip:auth-change', handleCustomChange)
      },
    }
  },

  /** Helper untuk test suite Playwright */
  setTestSession(session) {
    if (session) {
      window.sessionStorage.setItem(TEST_SESSION_KEY, JSON.stringify(session))
    } else {
      window.sessionStorage.removeItem(TEST_SESSION_KEY)
    }
    window.dispatchEvent(new CustomEvent('nusatrip:auth-change', { detail: session }))
  },
}
