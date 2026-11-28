import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { ToastContext } from '../../hooks/useToast'

/** Umpan balik singkat untuk aksi simpan, hapus, dan sunting. */
export function ToastProvider({ children }) {
  const [messages, setMessages] = useState([])
  const timers = useRef(new Map())

  const dismiss = useCallback((id) => {
    setMessages((list) => list.filter((item) => item.id !== id))
    const timer = timers.current.get(id)
    if (timer) {
      window.clearTimeout(timer)
      timers.current.delete(id)
    }
  }, [])

  const push = useCallback(
    (message, tone = 'success') => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
      setMessages((list) => [...list.slice(-2), { id, message, tone }])
      const timer = window.setTimeout(() => dismiss(id), 4200)
      timers.current.set(id, timer)
      return id
    },
    [dismiss],
  )

  useEffect(
    () => () => {
      timers.current.forEach((timer) => window.clearTimeout(timer))
    },
    [],
  )

  const value = useMemo(() => ({ push, dismiss }), [push, dismiss])

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="pointer-events-none fixed inset-x-4 bottom-4 z-[60] flex flex-col items-center gap-2 sm:inset-x-auto sm:right-6 sm:items-end"
      >
        {messages.map((item) => (
          <div
            key={item.id}
            className={`pointer-events-auto flex w-full max-w-sm animate-menu-in items-start gap-3 rounded-[18px] border px-4 py-3 text-[0.86rem] shadow-soft ${
              item.tone === 'error'
                ? 'border-[#C26D53] bg-[#FAEDEA] text-danger'
                : 'border-ebony/45 bg-white text-cafe-noir'
            }`}
          >
            <p className="flex-1 font-medium leading-relaxed">{item.message}</p>
            <button
              type="button"
              onClick={() => dismiss(item.id)}
              className="pressable -mr-1 -mt-0.5 rounded-control p-1 text-coffee hover:text-cafe-noir"
              aria-label="Tutup pemberitahuan"
            >
              <X aria-hidden="true" className="h-4 w-4" strokeWidth={2} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}
