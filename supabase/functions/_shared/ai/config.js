import { AIError } from './errors.js'

export function completionUrl(value) {
  try {
    const url = new URL(value)
    if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) throw new Error()
    const path = url.pathname.replace(/\/+$/, '')
    if (/\/v1\/v1(?:\/|$)|\/chat\/completions\/chat\/completions(?:\/|$)/i.test(path)) throw new Error()
    url.pathname = path.endsWith('/chat/completions') ? path : `${path}/chat/completions`
    return url.toString()
  } catch {
    throw new AIError('CONFIGURATION')
  }
}

export function readConfig(env) {
  const get = (key) => typeof env === 'function' ? env(key) : env[key]
  const number = (key, fallback, min, max, integer = true) => {
    const raw = get(key)
    const value = raw === undefined || raw === '' ? fallback : Number(raw)
    if (!Number.isFinite(value) || value < min || value > max || (integer && !Number.isInteger(value))) throw new AIError('CONFIGURATION')
    return value
  }
  const enabled = get('AI_ENABLED') ?? 'true'
  if (!['true', 'false'].includes(enabled)) throw new AIError('CONFIGURATION')
  if (enabled === 'false') throw new AIError('DISABLED')
  const model = get('AI_MODEL')?.trim()
  const apiKey = get('AI_API_KEY')?.trim()
  if (!model || model.length > 200 || !apiKey || /[\r\n]/.test(apiKey)) throw new AIError('CONFIGURATION')
  return {
    url: completionUrl(get('AI_BASE_URL')), model, apiKey,
    timeoutMs: number('AI_TIMEOUT_MS', 60000, 100, 120000),
    maxRetries: number('AI_MAX_RETRIES', 2, 0, 4),
    maxTokens: number('AI_MAX_TOKENS', 4000, 1, 16000),
    temperature: number('AI_DEFAULT_TEMPERATURE', 0.4, 0, 2, false),
  }
}
