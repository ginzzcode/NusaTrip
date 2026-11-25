import { useId, useRef, useState } from 'react'
import { MapPin, Sparkles, ArrowRight } from 'lucide-react'
import { InlineError } from '../ui/States'
import { destinationById } from '../../data/destinations'

const DEFAULT_INSPIRATIONS = [
  'Eksplorasi Pulau Dewata 4 hari bareng teman 3 orang dari Surabaya budget 6jt',
  'Honeymoon santai 4 hari di Ubud Bali dari Jakarta budget 10 juta',
  'Liburan keluarga ke Yogyakarta 3 hari naik kereta dari Jakarta',
  'Petualangan alam Bromo & Ijen 3 hari dari Malang',
]

export default function InitialPromptGate({
  initialValue = '',
  destinationId = '',
  isSubmitting = false,
  canCancel = false,
  onCancel,
  onSubmit,
}) {
  const [text, setText] = useState(initialValue)
  const [error, setError] = useState('')
  const textareaRef = useRef(null)
  const inputId = useId()
  const helpId = useId()
  const errorId = useId()

  const preselectedDestination = destinationId ? destinationById[destinationId] : null

  const inspirations = preselectedDestination
    ? [
        `Liburan ${preselectedDestination.daysIdeal} hari ke ${preselectedDestination.name} dari Jakarta bersama pasangan`,
        `Trip bareng teman ke ${preselectedDestination.name} budget hemat dari Surabaya`,
        `Liburan keluarga santai ke ${preselectedDestination.name} termasuk kuliner lokal`,
      ]
    : DEFAULT_INSPIRATIONS

  const handleSubmit = (event) => {
    event.preventDefault()
    if (isSubmitting) return
    const trimmed = text.trim()
    if (!trimmed) {
      setError('Isi prompt rencana perjalananmu terlebih dahulu sebelum melanjutkan.')
      textareaRef.current?.focus()
      return
    }
    setError('')
    onSubmit(trimmed)
  }

  const handleSelectChip = (chip) => {
    if (isSubmitting) return
    setText(chip)
    setError('')
    onSubmit(chip)
  }

  const describedBy = error ? `${helpId} ${errorId}` : helpId

  return (
    <section
      aria-labelledby="initial-prompt-heading"
      className="rounded-panel border border-ocean/35 bg-paper p-5 shadow-panel sm:p-8 animate-rise"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="eyebrow">Langkah Awal Wajib · Prompt AI</span>
        <span className="inline-flex items-center gap-1.5 rounded-pill border border-ocean/30 bg-ice px-2.5 py-1 text-[0.7rem] font-bold uppercase tracking-wider text-ocean">
          <Sparkles aria-hidden="true" className="h-3 w-3" />
          AI Adaptive Planner
        </span>
      </div>

      <h1 id="initial-prompt-heading" className="mt-4 font-display text-2xl leading-tight text-navy sm:text-4xl">
        Ceritakan rencana liburanmu terlebih dahulu
      </h1>
      <p id={helpId} className="mt-2.5 text-sm leading-relaxed text-body">
        Sebelum menyusun rencana, tulis keinginan liburanmu di bawah ini. Asisten AI NusaTrip akan menganalisis ceritamu dan menyesuaikan seluruh pertanyaan lanjutan agar relevan dengan rencanamu.
      </p>

      {preselectedDestination ? (
        <div className="mt-4 inline-flex items-center gap-2 rounded-pill border border-sky/50 bg-ice px-3.5 py-1.5 text-xs font-medium text-navy">
          <MapPin aria-hidden="true" className="h-3.5 w-3.5 text-ocean" />
          <span>
            Destinasi pilihan: <strong className="text-ocean">{preselectedDestination.name}</strong> ({preselectedDestination.province})
          </span>
        </div>
      ) : null}

      <form onSubmit={handleSubmit} noValidate className="mt-5">
        <label htmlFor={inputId} className="block text-xs font-semibold uppercase tracking-wider text-navy mb-2">
          Prompt rencana perjalanan <span aria-hidden="true" className="text-ocean">*</span>
        </label>
        <textarea
          ref={textareaRef}
          id={inputId}
          name="initialPrompt"
          rows={4}
          required
          maxLength={2000}
          value={text}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={describedBy}
          onChange={(event) => {
            setText(event.target.value)
            if (error && event.target.value.trim()) setError('')
          }}
          onKeyDown={(event) => {
            if ((event.ctrlKey || event.metaKey) && event.key === 'Enter' && !event.nativeEvent.isComposing) {
              handleSubmit(event)
            }
          }}
          placeholder="Contoh: Aku ingin liburan 4 hari ke Bali bareng keluarga 4 orang dari Jakarta dengan budget 8 juta, suka pantai dan kuliner..."
          className={`field resize-y text-sm sm:text-base w-full ${error ? 'field-error' : ''}`}
        />

        {error ? (
          <div id={errorId} className="mt-2.5">
            <InlineError>{error}</InlineError>
          </div>
        ) : null}

        <div className="mt-4">
          <p className="text-[0.72rem] font-semibold uppercase tracking-wider text-muted mb-2">
            Atau mulai cepat dengan contoh prompt:
          </p>
          <div className="flex flex-wrap gap-2">
            {inspirations.map((chip) => (
              <button
                key={chip}
                type="button"
                disabled={isSubmitting}
                onClick={() => handleSelectChip(chip)}
                className="pressable rounded-pill border border-line bg-ice px-3 py-1.5 text-left text-xs text-body transition-colors hover:border-ocean hover:text-navy disabled:opacity-50"
              >
                {chip}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
          <span className="text-xs text-muted">{text.length}/2000 karakter</span>
          <div className="flex flex-wrap items-center gap-2.5">
            {canCancel && onCancel ? (
              <button
                type="button"
                disabled={isSubmitting}
                onClick={onCancel}
                className="pressable inline-flex min-h-[44px] items-center rounded-btn border border-line bg-paper px-4 text-xs font-semibold text-body hover:border-ocean hover:text-navy"
              >
                Batal
              </button>
            ) : null}
            <button
              type="submit"
              disabled={isSubmitting}
              className="pressable inline-flex min-h-[48px] items-center justify-center gap-2 rounded-btn bg-action px-6 py-3 text-sm font-bold text-canvas hover:bg-action-hover disabled:opacity-60"
            >
              <Sparkles aria-hidden="true" className="h-4 w-4" />
              <span>{isSubmitting ? 'Menyiapkan perencanaan...' : 'Susun Pertanyaan & Rencana'}</span>
              <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </button>
          </div>
        </div>
      </form>
    </section>
  )
}
