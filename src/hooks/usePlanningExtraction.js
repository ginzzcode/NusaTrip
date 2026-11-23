import { useEffect, useRef, useState } from 'react'
import { ai } from '../services/ai'

export function usePlanningExtraction(prompt) {
  const [attempt, setAttempt] = useState(0)
  const [state, setState] = useState({ status: 'idle', data: null, error: '' })
  const retryAt = useRef(0)
  useEffect(() => {
    if (!prompt) return
    const controller = new AbortController()
    setState({ status: 'loading', data: null, error: '' })
    ai.extractPreferences({ text: prompt }, { signal: controller.signal }).then(
      (data) => { if (!controller.signal.aborted) setState({ status: 'ready', data, error: '' }) },
      (error) => {
        if (!controller.signal.aborted) {
          retryAt.current = Date.now() + (error.retryAfter || 0)
          setState({ status: 'error', data: null, error: error.message })
        }
      },
    )
    return () => controller.abort()
  }, [prompt, attempt])
  return { ...state, retry: () => {
    if (Date.now() >= retryAt.current) setAttempt((n) => n + 1)
  } }
}
