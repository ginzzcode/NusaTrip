const definitions = {
  CONFIGURATION: [503, 'Layanan AI belum dikonfigurasi.'],
  DISABLED: [503, 'Layanan AI sedang dinonaktifkan.'],
  UNAUTHORIZED: [401, 'Silakan masuk kembali untuk menggunakan AI.'],
  FORBIDDEN: [403, 'Akses tidak diizinkan.'],
  NOT_FOUND: [404, 'Perjalanan tidak ditemukan.'],
  INVALID_INPUT: [400, 'Permintaan tidak valid atau terlalu panjang.'],
  RATE_LIMIT: [429, 'Batas permintaan tercapai. Coba lagi nanti.'],
  PROVIDER_BAD_REQUEST: [502, 'Model tidak mendukung permintaan ini.'],
  PROVIDER_AUTH: [502, 'Koneksi layanan AI perlu diperiksa oleh pengelola.'],
  PROVIDER_NOT_FOUND: [502, 'Endpoint atau model AI tidak tersedia.'],
  PROVIDER_UNAVAILABLE: [503, 'Layanan AI sementara tidak tersedia.'],
  NETWORK: [503, 'Tidak dapat menghubungi layanan AI.'],
  TIMEOUT: [504, 'Layanan AI melewati batas waktu. Coba lagi.'],
  EMPTY_RESPONSE: [502, 'Layanan AI tidak memberikan jawaban.'],
  INVALID_OUTPUT: [502, 'Jawaban AI tidak memenuhi format yang aman.'],
  INTERNAL: [500, 'Permintaan tidak dapat diproses.'],
}

export class AIError extends Error {
  constructor(code, { retryable = false, retryAfter = null } = {}) {
    const [status, message] = definitions[code] || definitions.INTERNAL
    super(message)
    this.code = definitions[code] ? code : 'INTERNAL'
    this.status = status
    this.retryable = retryable
    this.retryAfter = retryAfter
  }
}

export function providerError(status, retryAfter) {
  if (status === 429) return new AIError('RATE_LIMIT', { retryable: true, retryAfter })
  if (status >= 500) return new AIError('PROVIDER_UNAVAILABLE', { retryable: true, retryAfter })
  if (status === 401 || status === 403) return new AIError('PROVIDER_AUTH')
  if (status === 404) return new AIError('PROVIDER_NOT_FOUND')
  return new AIError('PROVIDER_BAD_REQUEST')
}

export function safeError(error) {
  const normalized = error instanceof AIError ? error : new AIError('INTERNAL')
  return { code: normalized.code, message: normalized.message, retryable: normalized.retryable, retryAfter: normalized.retryAfter }
}
