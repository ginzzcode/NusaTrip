import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, X } from 'lucide-react'
import { useAuth } from '../../features/auth/useAuth'

export default function UnifiedAiChatInput() {
  const [prompt, setPrompt] = useState('')
  const navigate = useNavigate()
  const { user } = useAuth()

  const clearSavedPlanPrompt = () => {
    try {
      window.sessionStorage.removeItem('nusatrip:builder-session')
      window.sessionStorage.removeItem('nusatrip:onboarding-prefs')
    } catch {
      // Abaikan
    }
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    const trimmed = prompt.trim()
    const targetPlanningUrl = trimmed
      ? `/rencana?prompt=${encodeURIComponent(trimmed)}`
      : '/rencana'

    if (!trimmed) {
      clearSavedPlanPrompt()
    }

    // Periksa status otentikasi sesuai spesifikasi Authentication Gate
    if (!user) {
      if (trimmed) {
        try {
          window.sessionStorage.setItem('nusatrip:initial-prompt', trimmed)
        } catch {
          // Abaikan
        }
      }
      // Belum login: arahkan ke login page dengan target tujuan yang diminta
      navigate(`/login?returnTo=${encodeURIComponent(targetPlanningUrl)}`)
    } else {
      // Sudah login: langsung buka Trip Builder (wajib prompt awal jika kosong)
      navigate(targetPlanningUrl, trimmed ? undefined : { state: { freshPlan: true } })
    }
  }

  return (
    <div className="w-full max-w-3xl mx-auto">
      <form
        onSubmit={handleSubmit}
        className="trip-prompt group relative flex flex-col items-stretch rounded-panel border border-sky bg-paper p-2.5 shadow-panel sm:flex-row sm:items-center"
      >
        <label htmlFor="unified-ai-chat-input" className="sr-only">
          Tuliskan rencana perjalanan yang kamu impikan
        </label>
        <div className="relative flex min-w-0 flex-1 items-center">
          <input
            id="unified-ai-chat-input"
            type="text"
            maxLength={2000}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Aku ingin liburan 3 hari, budget Rp2 juta..."
            className="min-w-0 w-full rounded-btn bg-transparent px-3 py-4 text-sm text-navy placeholder:text-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ocean sm:px-4 sm:text-base"
          />
          {prompt ? (
            <button
              type="button"
              onClick={() => setPrompt('')}
               className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-btn text-body transition-colors hover:bg-ice hover:text-navy"
              aria-label="Bersihkan input"
            >
              <X aria-hidden="true" size={17} />
            </button>
          ) : null}
        </div>

        {/* Unified Chat Submit Button */}
        <button
          type="submit"
          className="prompt-submit pressable mt-2 inline-flex min-h-[52px] shrink-0 items-center justify-center gap-3 rounded-btn bg-action px-5 py-3.5 text-sm font-bold text-canvas hover:bg-action-hover sm:mt-0"
        >
          <span>{user ? 'Mulai susun rencana' : 'Login terlebih dahulu'}</span>
          <ArrowRight aria-hidden="true" className="h-4 w-4" strokeWidth={2.25} />
        </button>
      </form>

      {/* Helper Text */}
      <div className="mt-3.5 text-center">
        <p className="text-xs leading-relaxed text-muted">
          Bisa mulai tanpa menentukan destinasi.
          <Link
            to={user ? '/rencana' : '/login?returnTo=/rencana'}
            state={{ freshPlan: true }}
            onClick={clearSavedPlanPrompt}
            className="sr-only focus:not-sr-only focus:inline focus:ml-2 focus:text-ocean focus:underline"
            aria-label="Susun perjalanan saya"
          >
            Susun perjalanan saya
          </Link>
        </p>
      </div>
    </div>
  )
}
