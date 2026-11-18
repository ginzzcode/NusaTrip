import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, Compass, Sparkles } from 'lucide-react'
import Button from '../ui/Button'

const SUGGESTIONS = [
  'Liburan santai 3 hari di Bali, budget Rp2,5 juta',
  'Eksplor bahari 4 hari di Labuan Bajo',
  'Wisata budaya & candi 3 hari dari Yogyakarta',
  'Mendaki kawah 2 hari di Bromo',
]

export default function PromptPreview() {
  const [prompt, setPrompt] = useState('')
  const navigate = useNavigate()

  const handleSubmit = (e) => {
    e.preventDefault()
    const trimmed = prompt.trim()
    if (trimmed) {
      navigate(`/rencana?prompt=${encodeURIComponent(trimmed)}`)
    } else {
      navigate('/rencana')
    }
  }

  const handleSelectSuggestion = (text) => {
    setPrompt(text)
    navigate(`/rencana?prompt=${encodeURIComponent(text)}`)
  }

  return (
    <div className="w-full rounded-panel border border-line bg-shell p-5 shadow-panel sm:p-7">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <span className="eyebrow">Ceritakan Rencana Perjalanan Anda</span>
          <h2 className="mt-1 font-display text-[1.4rem] leading-snug sm:text-[1.65rem]">
            Mulai susun rencana perjalanan dalam hitungan detik
          </h2>
        </div>
        <span className="mt-1 inline-flex items-center gap-1.5 self-start rounded-pill border border-line bg-sand/80 px-2.5 py-1 text-[0.72rem] font-semibold text-muted sm:mt-0 sm:self-auto">
          <Sparkles aria-hidden="true" className="h-3 w-3 text-clay" />
          Rekomendasi Berbasis Skor Lokal
        </span>
      </div>

      <form onSubmit={handleSubmit} className="mt-4">
        <label htmlFor="ai-prompt-input" className="sr-only">
          Tuliskan keinginan liburan Anda
        </label>
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-stretch">
          <div className="relative flex-1">
            <input
              id="ai-prompt-input"
              type="text"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Contoh: Aku ingin liburan 3 hari dengan budget Rp2 juta di Bali..."
              className="field h-full w-full pr-10 text-[0.92rem]"
            />
            {prompt ? (
              <button
                type="button"
                onClick={() => setPrompt('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-ink text-xs"
                aria-label="Hapus teks"
              >
                ✕
              </button>
            ) : null}
          </div>

          {/* PRIMARY AI CTA */}
          <Button
            type="submit"
            size="lg"
            variant="accent"
            className="w-full shrink-0 sm:w-auto font-medium"
          >
            Mulai susun rencana
            <ArrowRight aria-hidden="true" className="h-4 w-4" strokeWidth={2} />
          </Button>
        </div>

        {/* Quick Suggestion Chips */}
        <div className="mt-3.5 flex flex-wrap items-center gap-2">
          <span className="text-[0.76rem] font-medium text-muted">Coba ide cepat:</span>
          {SUGGESTIONS.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => handleSelectSuggestion(item)}
              className="pressable inline-flex min-h-[32px] items-center rounded-pill border border-line/90 bg-sand/50 px-3 text-[0.78rem] text-graphite hover:border-ink/30 hover:bg-sand hover:text-ink"
            >
              {item}
            </button>
          ))}
        </div>
      </form>

      {/* Secondary Actions Row */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line/70 pt-4 text-[0.84rem]">
        <div className="flex items-center gap-3">
          <Button
            to="/rencana"
            variant="ghost"
            size="sm"
            className="text-graphite hover:text-ink"
          >
            Susun perjalanan saya
          </Button>
          <span className="text-line">•</span>
          <Button
            to="/jelajah"
            variant="ghost"
            size="sm"
            className="text-graphite hover:text-ink"
          >
            <Compass aria-hidden="true" className="h-3.5 w-3.5 text-clay" />
            Jelajahi destinasi
          </Button>
        </div>
        <p className="text-[0.76rem] text-muted">
          Tanpa perlu akun · Gratis disusun di peramban
        </p>
      </div>
    </div>
  )
}
