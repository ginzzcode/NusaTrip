import { useEffect, useRef, useState } from 'react'
import { ai } from '../services/ai'

export function usePlanningExtraction(prompt) {
  const [attempt, setAttempt] = useState(0)
  const requestKey = prompt ? `${prompt}::${attempt}` : ''
  const [state, setState] = useState({ key: '', status: 'idle', data: null, error: '' })
  const retryAt = useRef(0)

  useEffect(() => {
    if (!requestKey) return undefined
    const controller = new AbortController()
    ai.extractPreferences({ text: prompt }, { signal: controller.signal }).then(
      (data) => {
        if (!controller.signal.aborted) setState({ key: requestKey, status: 'ready', data, error: '' })
      },
      (error) => {
        if (!controller.signal.aborted) {
          retryAt.current = Date.now() + (error.retryAfter || 0)
          setState({ key: requestKey, status: 'error', data: null, error: error.message })
        }
      },
    )
    return () => controller.abort()
  }, [prompt, requestKey])

  const effective = !requestKey
    ? { status: 'idle', data: null, error: '' }
    : state.key === requestKey
      ? state
      : { status: 'loading', data: null, error: '' }

  return {
    status: effective.status,
    data: effective.data,
    error: effective.error,
    retry: () => {
      if (Date.now() >= retryAt.current) setAttempt((n) => n + 1)
    },
  }
}
