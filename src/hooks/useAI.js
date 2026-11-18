import { useCallback, useEffect, useRef, useState } from 'react'
import { ai } from '../services/ai'

export function useAI(feature) {
  const [state, setState] = useState({ status: 'idle', data: null, error: null })
  const controller = useRef(null)
  const lastPayload = useRef(null)
  const retryAt = useRef(0)
  useEffect(() => () => controller.current?.abort(), [])
  const run = useCallback(async (payload) => {
    controller.current?.abort()
    const current = new AbortController()
    controller.current = current
    lastPayload.current = payload
    setState({ status: 'loading', data: null, error: null })
    try {
      const data = await ai[feature](payload, { signal: current.signal })
      if (controller.current !== current || current.signal.aborted) return null
      const empty = (Array.isArray(data.recommendations) && !data.recommendations.length) || (Array.isArray(data.changes) && !data.changes.length)
      setState({ status: empty ? 'empty' : 'success', data, error: null })
      return data
    } catch (error) {
      if (controller.current === current && !current.signal.aborted) {
        retryAt.current = Date.now() + (error.retryAfter || 0)
        setState({ status: 'error', data: null, error })
      }
      return null
    }
  }, [feature])
  const retry = useCallback(() => {
    if (state.error?.retryable && Date.now() >= retryAt.current) return run(lastPayload.current)
    return null
  }, [run, state.error])
  return { ...state, run, retry }
}
