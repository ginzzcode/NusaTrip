import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Check, Sparkles } from 'lucide-react'
import Button from '../components/ui/Button'
import Notice from '../components/ui/Notice'
import { InlineError } from '../components/ui/States'
import { destinationById, destinationList, interestOptions, transportModes, travellerOrigins } from '../data/destinations'
import { parsePromptToPrefs } from '../lib/promptParser'
import { extractedPlanningPatch } from '../services/aiPlanningAdapter'
import { usePlanningExtraction } from '../hooks/usePlanningExtraction'
import { ai } from '../services/ai'
import PlanningExtractionStatus from '../components/PlanningExtractionStatus'
import { NOTICE } from '../lib/config'
import { formatRupiah } from '../lib/format'
import { tripService } from '../services/tripService'

const STEPS = [
  { id: 'asal', title: 'Titik keberangkatan', hint: 'Untuk memperkirakan waktu dan moda tempuh.' },
  { id: 'destinasi', title: 'Preferensi destinasi', hint: 'Boleh dilewati bila Anda belum menentukan tujuan.' },
  { id: 'anggaran', title: 'Anggaran dan durasi', hint: 'Angka ini menjadi batas atas penyusunan rute.' },
  { id: 'rombongan', title: 'Peserta dan transportasi', hint: 'Jumlah peserta mengubah total biaya.' },
  { id: 'minat', title: 'Minat perjalanan', hint: 'Pilih minimal satu agar rekomendasi terarah.' },
]

const budgetPresets = [
  { value: 3000000, label: 'Rp 3 juta', note: 'Perjalanan dekat dan hemat' },
  { value: 6000000, label: 'Rp 6 juta', note: 'Paling umum dipilih' },
  { value: 12000000, label: 'Rp 12 juta', note: 'Termasuk tujuan jauh' },
  { value: 20000000, label: 'Rp 20 juta', note: 'Rute panjang antar pulau' },
]

export default function TripBuilderPage() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const presetDestination = params.get('destinasi')
  const promptParam =
    params.get('prompt') ||
    params.get('cerita') ||
    (() => {
      try {
        return window.sessionStorage.getItem('nusatrip:initial-prompt')
      } catch {
        return null
      }
    })()

  const [activePrompt, setActivePrompt] = useState(promptParam || '')
  const [manualPromptInput, setManualPromptInput] = useState('')
  const [isAnalyzingPrompt, setIsAnalyzingPrompt] = useState(false)
  const [stepIndex, setStepIndex] = useState(0)
  const [errors, setErrors] = useState({})
  const [prefs, setPrefs] = useState(() => {
    const draft = tripService.readDraft()
    let initial = draft ?? {
      origin: '',
      destinationId: presetDestination ?? '',
      budget: 6000000,
      days: 5,
      travellers: 2,
      transport: 'pesawat',
      interests: [],
    }
    if (presetDestination) {
      initial = { ...initial, destinationId: presetDestination }
    }
    if (promptParam) {
      initial = parsePromptToPrefs(promptParam, initial)
      tripService.writeDraft(initial)
    }
    return initial
  })

  const extraction = usePlanningExtraction(activePrompt)
  const edited = useRef(new Set())
  useEffect(() => {
    if (!extraction.data) return
    const patch = extractedPlanningPatch(extraction.data)
    setPrefs((current) => {
      const next = { ...current, ...Object.fromEntries(Object.entries(patch).filter(([key]) => !edited.current.has(key))) }
      tripService.writeDraft(next)
      return next
    })
  }, [extraction.data])

  const handleManualPromptAnalyze = async () => {
    const text = manualPromptInput.trim()
    if (!text) return
    setIsAnalyzingPrompt(true)
    setActivePrompt(text)

    // Ekstraksi lokal cepat (optimistic update)
    const localPatch = parsePromptToPrefs(text, prefs)
    setPrefs(localPatch)
    tripService.writeDraft(localPatch)

    try {
      const aiData = await ai.extractPreferences({ text })
      if (aiData) {
        const patch = extractedPlanningPatch(aiData)
        setPrefs((current) => {
          const next = { ...current, ...Object.fromEntries(Object.entries(patch).filter(([key]) => !edited.current.has(key))) }
          tripService.writeDraft(next)
          return next
        })
      }
    } catch (err) {
      console.warn('Manual prompt AI extraction fallback:', err.message)
    } finally {
      setIsAnalyzingPrompt(false)
    }
  }

  const step = STEPS[stepIndex]
  const progress = ((stepIndex + 1) / STEPS.length) * 100

  const update = (patch) => {
    Object.keys(patch).forEach((key) => edited.current.add(key))
    setPrefs((current) => {
      const next = { ...current, ...patch }
      tripService.writeDraft(next)
      return next
    })
    setErrors({})
  }

  const toggleInterest = (id) => {
    edited.current.add('interests')
    setPrefs((current) => {
      const list = current.interests.includes(id)
        ? current.interests.filter((item) => item !== id)
        : [...current.interests, id]
      const next = { ...current, interests: list }
      tripService.writeDraft(next)
      return next
    })
    setErrors({})
  }

  const validateStep = () => {
    const next = {}
    if (step.id === 'asal' && !prefs.origin) next.origin = 'Pilih kota keberangkatan Anda.'
    if (step.id === 'anggaran') {
      if (!prefs.budget || prefs.budget < 800000) next.budget = 'Anggaran minimal Rp 800 ribu untuk satu orang.'
      if (!prefs.days || prefs.days < 2) next.days = 'Pilih durasi minimal 2 hari.'
      if (prefs.days > 21) next.days = 'Purwarupa ini membatasi durasi sampai 21 hari.'
    }
    if (step.id === 'rombongan') {
      if (!prefs.travellers || prefs.travellers < 1) next.travellers = 'Minimal satu peserta.'
      if (prefs.travellers > 12) next.travellers = 'Purwarupa ini membatasi 12 peserta.'
    }
    if (step.id === 'minat' && prefs.interests.length === 0)
      next.interests = 'Pilih minimal satu minat agar rekomendasi bisa dihitung.'
    setErrors(next)
    return Object.keys(next).length === 0
  }

  const goNext = () => {
    if (!validateStep()) return
    if (stepIndex < STEPS.length - 1) {
      setStepIndex(stepIndex + 1)
      window.scrollTo(0, 0)
      return
    }
    const query = new URLSearchParams({
      asal: prefs.origin,
      anggaran: String(prefs.budget),
      hari: String(prefs.days),
      orang: String(prefs.travellers),
      transport: prefs.transport,
      minat: prefs.interests.join(','),
    })
    if (prefs.destinationId) query.set('destinasi', prefs.destinationId)
    navigate(`/rekomendasi?${query.toString()}`)
  }

  const goBack = () => {
    if (stepIndex === 0) return
    setStepIndex(stepIndex - 1)
    window.scrollTo(0, 0)
  }

  const budgetPerPersonNote = useMemo(
    () => formatRupiah(Math.round(prefs.budget / Math.max(1, prefs.travellers))),
    [prefs.budget, prefs.travellers],
  )

  return (
    <div className="amber-glow-container min-h-[calc(100dvh-65px)] py-10 lg:py-14">
      {/* Ambient Radial Glow Layers */}
      <div className="amber-radial-1 opacity-60" aria-hidden="true" />
      <div className="amber-radial-2 opacity-50" aria-hidden="true" />

      <div className="shell relative z-10 grid gap-10 lg:grid-cols-[1fr_20rem] lg:gap-14">
        <div>
          <p className="eyebrow">Bangun rencana</p>
          <h1 className="mt-4 font-display text-[2rem] leading-tight tracking-[-0.025em] text-navy sm:text-[2.6rem]">
            Lima langkah singkat sebelum rute disusun
          </h1>

          {activePrompt || promptParam ? (
            <div className="mt-4 rounded-input border border-sky bg-ice px-4 py-3 text-[0.86rem] leading-relaxed text-body">
              <p className="font-semibold text-ocean">Preferensi terisi dari cerita Anda:</p>
              <p className="italic text-navy">&ldquo;{activePrompt || promptParam}&rdquo;</p>
              <p className="mt-1 text-[0.78rem] text-body">
                Anda dapat meninjau atau menyunting setiap langkah di bawah.
              </p>
            </div>
          ) : (
            <div className="mt-4 rounded-panel border border-sky/40 bg-ice/60 p-4 shadow-soft">
              <div className="flex items-center gap-2 mb-2">
                <Sparkles className="h-4 w-4 text-ocean" />
                <span className="font-semibold text-xs sm:text-sm text-navy">
                  Punya ide liburan? Ceritakan pada AI untuk mengisi langkah di bawah otomatis:
                </span>
              </div>
              <textarea
                rows={2}
                maxLength={2000}
                value={manualPromptInput}
                onChange={(e) => setManualPromptInput(e.target.value)}
                placeholder="Contoh: Liburan 4 hari ke Bali bareng teman 3 orang dari Surabaya budget 6 juta, suka pantai..."
                className="field resize-none text-xs sm:text-sm w-full bg-paper"
              />
              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1">
                  {[
                    'Eksplorasi Pulau Dewata 4 hari bareng teman budget 6jt',
                    'Jogja 3 hari berdua naik kereta',
                    'Bromo & Ijen 3 hari dari Surabaya',
                  ].map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => {
                        setManualPromptInput(chip)
                      }}
                      className="rounded-pill border border-line bg-paper px-2 py-0.5 text-[0.7rem] text-muted hover:text-navy hover:border-ocean transition-all"
                    >
                      {chip}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  disabled={!manualPromptInput.trim() || isAnalyzingPrompt}
                  onClick={handleManualPromptAnalyze}
                  className="pressable inline-flex items-center gap-1.5 rounded-btn bg-action px-3.5 py-1.5 text-xs font-semibold text-canvas hover:bg-action-hover disabled:opacity-50"
                >
                  <Sparkles className="h-3 w-3" />
                  <span>{isAnalyzingPrompt ? 'Menganalisis...' : 'Analisis AI'}</span>
                </button>
              </div>
            </div>
          )}

          <PlanningExtractionStatus {...extraction} />

          <nav aria-label="Langkah penyusunan" className="mt-8">
            <ol className="flex flex-wrap gap-x-6 gap-y-2">
              {STEPS.map((item, index) => {
                const state = index < stepIndex ? 'done' : index === stepIndex ? 'current' : 'upcoming'
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => index <= stepIndex && setStepIndex(index)}
                      disabled={index > stepIndex}
                      aria-current={state === 'current' ? 'step' : undefined}
                      className={`inline-flex min-h-[40px] items-center gap-2 rounded-pill pr-3 text-[0.82rem] font-semibold transition-colors duration-180 ${
                        state === 'current'
                          ? 'text-navy'
                          : state === 'done'
                            ? 'text-body hover:text-ocean'
                            : 'text-muted'
                      }`}
                    >
                      <span
                        className={`inline-flex h-6 w-6 items-center justify-center rounded-pill border text-[0.7rem] transition-colors duration-180 ${
                          state === 'done'
                            ? 'border-action bg-action text-canvas'
                            : state === 'current'
                              ? 'border-ocean bg-ice text-ocean'
                              : 'border-line bg-paper text-muted'
                        }`}
                      >
                        {state === 'done' ? (
                          <Check aria-hidden="true" className="h-3 w-3" strokeWidth={3} />
                        ) : (
                          index + 1
                        )}
                      </span>
                      {item.title}
                    </button>
                  </li>
                )
              })}
            </ol>
            <div
              className="mt-4 h-1.5 w-full overflow-hidden rounded-pill bg-line"
              role="progressbar"
              aria-valuenow={Math.round(progress)}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Kemajuan pengisian"
            >
              <div
                className="h-full rounded-pill bg-sky transition-all duration-300 ease-natural"
                style={{ width: `${progress}%` }}
              />
            </div>
          </nav>

          <form
            className="mt-10"
            onSubmit={(event) => {
              event.preventDefault()
              goNext()
            }}
            noValidate
          >
            <div className="rounded-panel border border-line bg-paper p-6 shadow-soft sm:p-8">
              <p className="text-[0.74rem] font-bold uppercase tracking-[0.1em] text-ocean">
                Langkah {stepIndex + 1} dari {STEPS.length}
              </p>
              <h2 className="mt-2 font-display text-[1.6rem] leading-tight text-navy">{step.title}</h2>
              <p className="mt-1.5 text-[0.9rem] text-muted">{step.hint}</p>

              <div className="mt-7">
                {step.id === 'asal' ? <StepOrigin prefs={prefs} update={update} errors={errors} /> : null}
                {step.id === 'destinasi' ? (
                  <StepDestination prefs={prefs} update={update} />
                ) : null}
                {step.id === 'anggaran' ? <StepBudget prefs={prefs} update={update} errors={errors} /> : null}
                {step.id === 'rombongan' ? <StepParty prefs={prefs} update={update} errors={errors} /> : null}
                {step.id === 'minat' ? (
                  <StepInterests prefs={prefs} toggleInterest={toggleInterest} errors={errors} />
                ) : null}
              </div>
            </div>

            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
              <Button variant="ghost" onClick={goBack} disabled={stepIndex === 0}>
                <ArrowLeft aria-hidden="true" className="h-4 w-4" strokeWidth={2} />
                Kembali
              </Button>
              <Button type="submit" variant="accent">
                {stepIndex === STEPS.length - 1 ? 'Lihat rekomendasi' : 'Lanjut'}
                <ArrowRight aria-hidden="true" className="h-4 w-4" strokeWidth={2} />
              </Button>
            </div>
          </form>
        </div>

        <aside className="lg:pt-2">
          <div className="rounded-panel border border-line bg-ice p-6 lg:sticky lg:top-24">
            <h2 className="font-sans text-[0.95rem] font-bold text-navy">Ringkasan sementara</h2>
            <dl className="mt-4 space-y-3 text-[0.88rem]">
              <Row label="Dari" value={prefs.origin || 'Belum dipilih'} />
              <Row
                label="Destinasi"
                value={prefs.destinationId ? destinationById[prefs.destinationId]?.name : 'Belum ditentukan'}
              />
              <Row label="Anggaran total" value={formatRupiah(prefs.budget)} />
              <Row label="Setara per orang" value={budgetPerPersonNote} />
              <Row label="Durasi" value={`${prefs.days} hari`} />
              <Row label="Peserta" value={`${prefs.travellers} orang`} />
              <Row
                label="Transportasi"
                value={transportModes.find((item) => item.id === prefs.transport)?.label ?? '-'}
              />
              <Row
                label="Minat"
                value={
                  prefs.interests.length
                    ? prefs.interests
                        .map((id) => interestOptions.find((item) => item.id === id)?.label ?? id)
                        .join(', ')
                    : 'Belum dipilih'
                }
              />
            </dl>
            <div className="mt-5 border-t border-line pt-4">
              <Notice>Draf tersimpan otomatis di peramban ini. {NOTICE.budget}</Notice>
            </div>
          </div>
        </aside>
      </div>
    </div>
  )
}

function Row({ label, value }) {
  return (
    <div className="flex justify-between gap-4 border-b border-line pb-2">
      <dt className="text-body">{label}</dt>
      <dd className="text-right font-medium text-navy">{value}</dd>
    </div>
  )
}

function StepOrigin({ prefs, update, errors }) {
  return (
    <fieldset>
      <legend className="sr-only">Kota keberangkatan</legend>
      <div className="flex flex-wrap gap-2">
        {travellerOrigins.map((origin) => {
          const active = prefs.origin === origin
          return (
            <button
              key={origin}
              type="button"
              onClick={() => update({ origin })}
              aria-pressed={active}
              className={`pressable min-h-[44px] rounded-pill border px-4 text-[0.88rem] font-semibold transition-all ${
                active
                  ? 'border-ocean bg-ice text-ocean'
                  : 'border-line bg-paper text-body hover:border-ocean hover:text-navy'
              }`}
            >
              {origin}
            </button>
          )
        })}
      </div>
      <div className="mt-5 max-w-sm">
        <label htmlFor="origin-manual" className="text-[0.8rem] font-semibold text-body">
          Atau tulis kota lain
        </label>
        <input
          id="origin-manual"
          value={prefs.origin}
          onChange={(event) => update({ origin: event.target.value })}
          placeholder="Contoh: Manado"
          className={`field mt-2 ${errors.origin ? 'field-error' : ''}`}
        />
      </div>
      {errors.origin ? <div className="mt-3"><InlineError>{errors.origin}</InlineError></div> : null}
    </fieldset>
  )
}

function StepDestination({ prefs, update }) {
  const popular = destinationList.slice(0, 8)
  return (
    <fieldset>
      <legend className="sr-only">Preferensi destinasi</legend>
      <button
        type="button"
        onClick={() => update({ destinationId: '' })}
        aria-pressed={!prefs.destinationId}
        className={`pressable flex w-full items-start gap-4 rounded-card border p-4 text-left transition-all ${
          !prefs.destinationId
            ? 'border-ocean bg-ice text-navy'
            : 'border-line bg-paper text-body hover:border-ocean hover:text-navy'
        }`}
      >
        <span
          aria-hidden="true"
          className={`mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-pill border transition-colors duration-180 ${
            !prefs.destinationId ? 'border-action bg-action text-canvas' : 'border-muted'
          }`}
        >
          {!prefs.destinationId ? <Check className="h-3 w-3" strokeWidth={3} /> : null}
        </span>
        <span>
          <span className="block text-[1rem] font-semibold text-navy">Saya belum menentukan tujuan</span>
          <span className="mt-1 block text-[0.88rem] leading-relaxed text-body">
            NusaTrip AI memilih destinasi berdasarkan anggaran, durasi, dan minat Anda. Ini jalur
            yang paling sering dipakai.
          </span>
        </span>
      </button>

      <p className="mt-6 text-[0.8rem] font-semibold text-body">Atau pilih satu destinasi utama bila sudah ada</p>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {popular.map((destination) => {
          const active = prefs.destinationId === destination.id
          return (
            <button
              key={destination.id}
              type="button"
              onClick={() => update({ destinationId: active ? '' : destination.id })}
              aria-pressed={active}
              className={`pressable flex min-h-[44px] items-center justify-between gap-3 rounded-btn border px-4 py-3 text-left text-[0.88rem] transition-all ${
                active
                  ? 'border-ocean bg-ice text-ocean'
                  : 'border-line bg-paper text-body hover:border-ocean hover:text-navy'
              }`}
            >
              <span className="font-medium">{destination.name}</span>
              <span className={active ? 'text-ocean' : 'text-muted'}>
                {destination.province}
              </span>
            </button>
          )
        })}
      </div>
      <p className="mt-4 text-[0.82rem] leading-relaxed text-muted">
        Daftar ini hanya sebagian katalog. Sisa destinasi bisa Anda lihat di halaman Jelajah.
      </p>
    </fieldset>
  )
}

function StepBudget({ prefs, update, errors }) {
  return (
    <fieldset>
      <legend className="sr-only">Anggaran dan durasi</legend>
      <p className="text-[0.8rem] font-semibold text-body">Anggaran total untuk seluruh peserta</p>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {budgetPresets.map((preset) => {
          const active = prefs.budget === preset.value
          return (
            <button
              key={preset.value}
              type="button"
              onClick={() => update({ budget: preset.value })}
              aria-pressed={active}
              className={`pressable rounded-card border p-4 text-left transition-all ${
                active
                  ? 'border-ocean bg-ice text-navy'
                  : 'border-line bg-paper text-body hover:border-ocean hover:text-navy'
              }`}
            >
              <span className="block font-display text-[1.3rem] text-navy">{preset.label}</span>
              <span className="mt-0.5 block text-[0.82rem] text-body">{preset.note}</span>
            </button>
          )
        })}
      </div>

      <div className="mt-5 grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="budget-manual" className="text-[0.8rem] font-semibold text-body">
            Anggaran lain (rupiah)
          </label>
          <input
            id="budget-manual"
            type="number"
            min="800000"
            step="100000"
            value={prefs.budget}
            onChange={(event) => update({ budget: Number(event.target.value) })}
            className={`field mt-2 ${errors.budget ? 'field-error' : ''}`}
          />
          {errors.budget ? <div className="mt-2"><InlineError>{errors.budget}</InlineError></div> : null}
        </div>

        <div>
          <label htmlFor="days" className="text-[0.8rem] font-semibold text-body">
            Durasi: {prefs.days} hari
          </label>
          <input
            id="days"
            type="range"
            min="2"
            max="21"
            value={prefs.days}
            onChange={(event) => update({ days: Number(event.target.value) })}
            className="mt-4 w-full"
          />
          <div className="mt-2 flex justify-between text-[0.75rem] text-muted">
            <span>2 hari</span>
            <span>21 hari</span>
          </div>
          {errors.days ? <div className="mt-2"><InlineError>{errors.days}</InlineError></div> : null}
        </div>
      </div>
    </fieldset>
  )
}

function StepParty({ prefs, update, errors }) {
  return (
    <fieldset>
      <legend className="sr-only">Peserta dan transportasi</legend>
      <label htmlFor="travellers" className="text-[0.8rem] font-semibold text-body">
        Jumlah peserta
      </label>
      <div className="mt-2 flex items-center gap-3">
        <Button
          variant="outline"
          size="sm"
          onClick={() => update({ travellers: Math.max(1, prefs.travellers - 1) })}
          aria-label="Kurangi peserta"
        >
          -
        </Button>
        <input
          id="travellers"
          type="number"
          min="1"
          max="12"
          value={prefs.travellers}
          onChange={(event) => update({ travellers: Number(event.target.value) })}
          className={`field w-24 text-center ${errors.travellers ? 'field-error' : ''}`}
        />
        <Button
          variant="outline"
          size="sm"
          onClick={() => update({ travellers: Math.min(12, prefs.travellers + 1) })}
          aria-label="Tambah peserta"
        >
          Tambah peserta
        </Button>
        <span className="text-[0.84rem] text-muted">maksimal 12</span>
      </div>
      {errors.travellers ? <div className="mt-2"><InlineError>{errors.travellers}</InlineError></div> : null}

      <p className="mt-8 text-[0.8rem] font-semibold text-body">Cara berpindah antartitik</p>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {transportModes.map((mode) => {
          const active = prefs.transport === mode.id
          return (
            <button
              key={mode.id}
              type="button"
              onClick={() => update({ transport: mode.id })}
              aria-pressed={active}
              className={`pressable rounded-card border p-4 text-left transition-all ${
                active
                  ? 'border-ocean bg-ice text-navy'
                  : 'border-line bg-paper text-body hover:border-ocean hover:text-navy'
              }`}
            >
              <span className="block text-[0.95rem] font-semibold text-navy">{mode.label}</span>
              <span className={`mt-0.5 block text-[0.82rem] ${active ? 'text-ocean' : 'text-muted'}`}>
                {mode.note}
              </span>
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}

function StepInterests({ prefs, toggleInterest, errors }) {
  return (
    <fieldset>
      <legend className="sr-only">Minat perjalanan</legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {interestOptions.map((interest) => {
          const active = prefs.interests.includes(interest.id)
          return (
            <button
              key={interest.id}
              type="button"
              onClick={() => toggleInterest(interest.id)}
              aria-pressed={active}
              className={`pressable flex min-h-[48px] items-center justify-between gap-3 rounded-btn border px-4 text-left text-[0.9rem] font-medium transition-all ${
                active
                  ? 'border-ocean bg-ice text-navy'
                  : 'border-line bg-paper text-body hover:border-ocean hover:text-navy'
              }`}
            >
              {interest.label}
              {active ? (
                <Check aria-hidden="true" className="h-4 w-4 shrink-0 text-ocean" strokeWidth={2.5} />
              ) : null}
            </button>
          )
        })}
      </div>
      {errors.interests ? (
        <div className="mt-3">
          <InlineError>{errors.interests}</InlineError>
        </div>
      ) : null}
      <p className="mt-4 text-[0.82rem] leading-relaxed text-muted">
        Pilihan Anda menentukan urutan rekomendasi dan alasan yang ditampilkan di langkah berikutnya.
      </p>
    </fieldset>
  )
}
