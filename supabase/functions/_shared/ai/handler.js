import { AIError, safeError } from './errors.js'
import { readConfig } from './config.js'
import { createAIClient } from './client.js'
import { createAIServices } from './services.js'
import { requestSchema } from './schemas.js'

async function readPayload(request) {
  if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json')) throw new AIError('INVALID_INPUT')
  const reader = request.body?.getReader()
  if (!reader) throw new AIError('INVALID_INPUT')
  let bytes = 0
  const chunks = []
  while (true) {
    const { value, done } = await reader.read()
    if (done) break
    bytes += value.byteLength
    if (bytes > 49152) { await reader.cancel(); throw new AIError('INVALID_INPUT') }
    chunks.push(value)
  }
  const buffer = new Uint8Array(bytes)
  let offset = 0
  for (const chunk of chunks) { buffer.set(chunk, offset); offset += chunk.length }
  try {
    const result = requestSchema.safeParse(JSON.parse(new TextDecoder().decode(buffer)))
    if (!result.success) throw new AIError('INVALID_INPUT')
    return result.data
  } catch { throw new AIError('INVALID_INPUT') }
}

export function createHandler({ env, authenticate, consumeQuota, loadTrip, clientFactory = createAIClient, logUsage = null }) {
  return async (request) => {
    const headers = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Expose-Headers': 'Retry-After',
      'Content-Type': 'application/json', 'Cache-Control': 'no-store',
    }
    const respond = (body, status = 200) => new Response(JSON.stringify(body), { status, headers })
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers })
    const startedAt = Date.now()
    let identity = null
    let input = null
    let totalTokens = 0
    let usageStatus = 'success'
    let errorCode = null
    try {
      if (request.method !== 'POST') return respond({ ok: false, error: safeError(new AIError('INVALID_INPUT')) }, 405)
      const token = request.headers.get('Authorization')?.match(/^Bearer ([^\s]+)$/i)?.[1]
      if (!token || token.length > 8192) throw new AIError('UNAUTHORIZED')
      identity = await authenticate(token)
      if (!identity?.user?.id) throw new AIError('UNAUTHORIZED')
      input = await readPayload(request)
      if (!await consumeQuota(identity)) {
        usageStatus = 'rate_limited'
        throw new AIError('RATE_LIMIT', { retryable: true, retryAfter: 60000 })
      }
      if (input.feature === 'health') {
        let config
        try { config = readConfig(env) } catch {
          return respond({ ok: true, data: { configurationValid: false, providerReachable: false, model: null, health: 'unconfigured' } })
        }
        try {
          await clientFactory(config).complete({ messages: [{ role: 'user', content: 'Reply only OK. Do not explain.' }], maxTokens: Math.min(config.maxTokens, 1024), temperature: null, timeoutMs: Math.min(config.timeoutMs, 30000) })
          return respond({ ok: true, data: { configurationValid: true, providerReachable: true, model: config.model, health: 'healthy' } })
        } catch (error) {
          return respond({ ok: true, data: { configurationValid: true, providerReachable: !['NETWORK', 'TIMEOUT'].includes(error.code), model: config.model, health: 'unhealthy', code: safeError(error).code } })
        }
      }
      let trip
      if (input.feature === 'modifyItinerary') {
        trip = await loadTrip(identity, input.tripId)
        if (!trip || trip.user_id !== identity.user.id) throw new AIError('NOT_FOUND')
      }
      const config = readConfig(env)
      if (input.options?.maxTokens > config.maxTokens) throw new AIError('INVALID_INPUT')
      const client = clientFactory(config, {
        onUsage: (usage) => {
          totalTokens += Number(usage?.total_tokens || 0) || 0
        },
      })
      const services = createAIServices(client)
      const data = input.feature === 'modifyItinerary'
        ? await services.modifyItinerary(input, trip)
        : await services[input.feature](input)
      return respond({ ok: true, data })
    } catch (error) {
      const safe = safeError(error)
      if (usageStatus !== 'rate_limited') usageStatus = 'error'
      errorCode = safe.code || 'INTERNAL'
      if (safe.retryAfter !== null) headers['Retry-After'] = String(Math.ceil(safe.retryAfter / 1000))
      return respond({ ok: false, error: safe }, error instanceof AIError ? error.status : 500)
    } finally {
      if (logUsage && identity?.user?.id && input?.feature && input.feature !== 'health') {
        await Promise.resolve(logUsage(identity, {
          feature: input.feature,
          status: usageStatus,
          errorCode,
          durationMs: Math.max(0, Date.now() - startedAt),
          totalTokens,
        })).catch(() => {})
      }
    }
  }
}
