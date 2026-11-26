import { AIError, providerError } from './errors.js'

export function retryDelay(value, now = Date.now()) {
  if (!value) return null
  const seconds = Number(value)
  const delay = Number.isFinite(seconds) ? seconds * 1000 : Date.parse(value) - now
  return Number.isFinite(delay) ? Math.max(0, delay) : null
}

export function createAIClient(config, { fetchImpl = fetch, sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)), onUsage = null } = {}) {
  // Capability negotiation is bounded separately from transient retries.
  const unsupported = new Set()
  return {
    async complete({ messages, model = config.model, timeoutMs = config.timeoutMs, maxTokens = config.maxTokens, temperature = config.temperature, json = false }) {
      const deadline = Date.now() + timeoutMs
      let retries = 0
      let negotiations = 0
      while (true) {
        const remaining = deadline - Date.now()
        if (remaining <= 0) throw new AIError('TIMEOUT', { retryable: true })
        const controller = new AbortController()
        const timer = setTimeout(() => controller.abort(), remaining)
        let failure
        try {
          const body = { model, messages, stream: false }
          // Nemotron defaults to reasoning, which can exhaust the JSON output budget.
          if (/nemotron/i.test(model) && !unsupported.has('chat_template_kwargs')) body.chat_template_kwargs = { enable_thinking: false }
          if (/nemotron/i.test(model) && !unsupported.has('reasoning_effort')) body.reasoning_effort = 'none'
          if (!unsupported.has('temperature') && temperature !== null) body.temperature = temperature
          if (!unsupported.has('max_tokens')) body.max_tokens = maxTokens
          if (json && !unsupported.has('response_format')) body.response_format = { type: 'json_object' }
          const response = await fetchImpl(config.url, {
            method: 'POST', redirect: 'error', signal: controller.signal,
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${config.apiKey}` },
            body: JSON.stringify(body),
          })
          // Bound provider responses before parsing; never log their contents.
          const reader = response.body?.getReader()
          const chunks = []
          let bytes = 0
          if (reader) {
            while (true) {
              const { value, done } = await reader.read()
              if (done) break
              bytes += value.byteLength
              if (bytes > 262144) { await reader.cancel(); throw new AIError('INVALID_OUTPUT') }
              chunks.push(value)
            }
          }
          const buffer = new Uint8Array(bytes)
          let offset = 0
          for (const chunk of chunks) { buffer.set(chunk, offset); offset += chunk.length }
          const text = new TextDecoder().decode(buffer)
          if (!response.ok) {
            if ([400, 422].includes(response.status) && negotiations < 5) {
              let detail = ''
              try {
                const error = JSON.parse(text).error
                detail = `${error?.param || ''} ${error?.message || ''}`
              } catch { /* Non-JSON provider errors are normalized below. */ }
              const parameter = ['temperature', 'max_tokens', 'response_format', 'chat_template_kwargs', 'reasoning_effort'].find((key) =>
                Object.hasOwn(body, key) && new RegExp(`\\b${key}\\b`, 'i').test(detail) && /unsupported|not supported|not allowed|unknown|unrecognized|not permitted|only.*default/i.test(detail))
              if (parameter) { unsupported.add(parameter); negotiations += 1; continue }
            }
            failure = providerError(response.status, retryDelay(response.headers.get('Retry-After')))
          } else {
            let payload
            try { payload = JSON.parse(text) } catch { throw new AIError('INVALID_OUTPUT') }
            const choice = payload?.choices?.[0]
            if (choice?.finish_reason === 'length') {
              console.warn('AI completion truncated at configured token budget', JSON.stringify({ outputCharacters: choice?.message?.content?.length || 0, reasoningTokens: payload?.usage?.completion_tokens_details?.reasoning_tokens ?? null }))
              throw new AIError('INVALID_OUTPUT')
            }
            const content = choice?.message?.content
            if (typeof content !== 'string' || !content.trim()) throw new AIError('EMPTY_RESPONSE')
            if (onUsage && payload?.usage) {
              try { onUsage(payload.usage) } catch { /* Optional telemetry never fails completion. */ }
            }
            return content.trim()
          }
        } catch (error) {
          if (error instanceof AIError) throw error
          failure = new AIError(controller.signal.aborted ? 'TIMEOUT' : 'NETWORK', { retryable: true })
        } finally {
          clearTimeout(timer)
        }
        if (!failure.retryable || retries >= config.maxRetries) throw failure
        const delay = Math.max(failure.retryAfter ?? 0, 500 * 2 ** retries)
        // Do not shorten Retry-After or sleep beyond the request deadline.
        if (delay >= deadline - Date.now()) throw failure
        retries += 1
        await sleep(delay)
      }
    },
  }
}
