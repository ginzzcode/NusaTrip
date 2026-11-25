import { supabase, isSupabaseConfigured } from '../lib/supabaseClient'

export class AIRequestError extends Error {
  constructor(code, message, retryable = false, retryAfter = null) {
    super(message)
    this.code = code
    this.retryable = retryable
    this.retryAfter = retryAfter
  }
}

async function request(feature, payload = {}, { signal } = {}) {
  if (!isSupabaseConfigured()) throw new AIRequestError('CONFIGURATION', 'Hubungkan Supabase untuk menggunakan AI.')
  // Gunakan sesi asli Supabase Auth SDK; sesi demo/lokal tanpa token Supabase tidak memanggil API remote
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession()
  if (sessionError || !sessionData?.session?.access_token) {
    throw new AIRequestError('UNAUTHORIZED', 'Silakan masuk ke Supabase untuk menggunakan AI.')
  }
  const session = sessionData.session
  const controller = new AbortController()
  const abort = () => controller.abort()
  signal?.addEventListener('abort', abort, { once: true })
  if (signal?.aborted) controller.abort()
  const timer = setTimeout(abort, 250000)
  try {
    const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL.replace(/\/+$/, '')}/functions/v1/ai`, {
      method: 'POST', signal: controller.signal,
      headers: { 'Content-Type': 'application/json', apikey: import.meta.env.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${session.access_token}` },
      body: JSON.stringify({ ...payload, feature }),
    })
    let result
    try { result = await response.json() } catch { throw new AIRequestError('INVALID_RESPONSE', 'Server AI tidak memberikan jawaban yang valid.') }
    if (!response.ok || result.ok !== true) {
      const code = result.error?.code || 'UNAVAILABLE'
      // Only the normalized Edge Function envelope is shown, never raw gateway/provider errors.
      const safeMessages = {
        CONFIGURATION: 'Layanan AI belum dikonfigurasi.', DISABLED: 'Layanan AI sedang dinonaktifkan.',
        UNAUTHORIZED: 'Silakan masuk kembali untuk menggunakan AI.', NOT_FOUND: 'Perjalanan tidak ditemukan.',
        INVALID_INPUT: 'Permintaan tidak valid atau terlalu panjang.', RATE_LIMIT: 'Batas permintaan tercapai. Coba lagi nanti.',
        TIMEOUT: 'Layanan AI melewati batas waktu. Coba lagi.', INVALID_OUTPUT: 'Jawaban AI tidak memenuhi format yang aman.',
        EMPTY_RESPONSE: 'Layanan AI tidak memberikan jawaban.',
      }
      throw new AIRequestError(code, safeMessages[code] || 'Layanan AI tidak tersedia. Coba lagi nanti.', result.error?.retryable === true, result.error?.retryAfter ?? null)
    }
    if (result.data === undefined || result.data === null) throw new AIRequestError('EMPTY_RESPONSE', 'Layanan AI tidak memberikan jawaban.')
    return result.data
  } catch (error) {
    if (error instanceof AIRequestError) throw error
    throw new AIRequestError(controller.signal.aborted ? 'TIMEOUT' : 'NETWORK', controller.signal.aborted ? 'Permintaan AI dibatalkan atau melewati batas waktu.' : 'Koneksi AI terputus. Coba lagi.', true)
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', abort)
  }
}

export const ai = {
  chat: (payload, options) => request('chat', payload, options),
  extractPreferences: (payload, options) => request('extractPreferences', payload, options),
  generateQuestions: (payload, options) => request('generateQuestions', payload, options),
  recommendDestinations: (payload = {}, options) => request('recommendDestinations', payload, options),
  generateItinerary: (payload, options) => request('generateItinerary', payload, options),
  modifyItinerary: (payload, options) => request('modifyItinerary', payload, options),
  health: (options) => request('health', {}, options),
}
