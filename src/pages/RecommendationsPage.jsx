import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Check, Plus, Sparkles } from 'lucide-react'
import Button from '../components/ui/Button'
import Notice from '../components/ui/Notice'
import Photo from '../components/ui/Photo'
import { EmptyState, InlineError } from '../components/ui/States'
import { SkeletonGrid } from '../components/ui/Skeleton'
import { estimateBudget, scoreDestinations } from '../services/recommendMock'
import { buildItinerary } from '../services/itineraryMock'
import { ai } from '../services/ai'
import { generatedItinerary, planningExtraContext, planningPreferences } from '../services/aiPlanningAdapter'
import { destinationById } from '../data/destinations'
import { tripService } from '../services/tripService'
import { NOTICE } from '../lib/config'
import { formatRupiah } from '../lib/format'
import { categoryLabel } from '../lib/labels'

export default function RecommendationsPage() {
  const [params] = useSearchParams()
  const navigate = useNavigate()

  const draft = useMemo(() => tripService.readDraft() || {}, [])

  const prefs = useMemo(
    () => ({
      ...draft,
      origin: params.get('asal') || draft.origin || '',
      destinationId: params.get('destinasi') || draft.destinationId || '',
      destinationText: params.get('tujuan') || draft.destinationText || '',
      budget: Number(params.get('anggaran')) || draft.budget || 3000000,
      days: Number(params.get('hari')) || draft.days || 3,
      travellers: Number(params.get('orang')) || draft.travellers || 1,
      transport: params.get('transport') || draft.transport || 'pesawat',
      interests: params.get('minat')
        ? params.get('minat').split(',').filter(Boolean)
        : draft.interests && draft.interests.length
          ? draft.interests
          : [],
    }),
    [params, draft],
  )

  const [selected, setSelected] = useState([])
  const [actionError, setActionError] = useState('')
  const [saving, setSaving] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const missingPrefs = !prefs.origin || !prefs.interests.length
  const requestKey = missingPrefs ? '' : `${JSON.stringify(prefs)}::${attempt}`
  const [fetchState, setFetchState] = useState({ key: '', status: 'loading', scored: [], error: '' })
  const generation = useRef(null)
  const retryAt = useRef(0)

  useEffect(() => {
    if (missingPrefs) return undefined
    const controller = new AbortController()
    ai.recommendDestinations(
      { preferences: planningPreferences(prefs), ...planningExtraContext(prefs) },
      { signal: controller.signal },
    ).then((result) => {
      if (controller.signal.aborted) return
      const items = result.recommendations.map((item) => {
        const destination = destinationById[item.destinationId]
        if (!destination) throw new Error('Destinasi jawaban AI tidak dikenal.')
        const estimatedPerPerson = estimateBudget(destination, prefs.days, prefs.transport)
        return { destination, reasons: [item.explanation], cautions: [], estimatedPerPerson, estimatedTotal: estimatedPerPerson * prefs.travellers }
      })
      setFetchState({ key: requestKey, status: 'ready', scored: items, error: '' })
      setSelected([])
    }).catch((cause) => {
      if (!controller.signal.aborted) {
        if (cause.code === 'UNAUTHORIZED') {
          try {
            const fallbackItems = scoreDestinations(prefs)
            if (fallbackItems && fallbackItems.length > 0) {
              setFetchState({ key: requestKey, status: 'ready', scored: fallbackItems.slice(0, 5), error: '' })
              setSelected([])
              return
            }
          } catch {
            // Abaikan
          }
        }
        retryAt.current = Date.now() + (cause.retryAfter || 0)
        setFetchState({ key: requestKey, status: 'error', scored: [], error: cause.message })
      }
    })
    return () => controller.abort()
  }, [prefs, missingPrefs, requestKey])

  const status = !missingPrefs && fetchState.key !== requestKey ? 'loading' : fetchState.status
  const scored = fetchState.key === requestKey ? fetchState.scored : []
  const error = actionError || (fetchState.key === requestKey ? fetchState.error : '')
  const setError = setActionError

  useEffect(() => () => generation.current?.abort(), [])

  const toggle = (id) => {
    setSelected((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    )
    setError('')
  }

  const pickTop = () => setSelected(scored.slice(0, Math.min(3, prefs.days)).map((item) => item.destination.id))

  const createItinerary = async () => {
    if (saving) return
    if (Date.now() < retryAt.current) return
    if (selected.length === 0) {
      setError('Pilih minimal satu destinasi untuk disusun menjadi itinerary.')
      return
    }
    if (selected.length > prefs.days) {
      setError('Pilih paling banyak satu destinasi per hari agar semua tujuan mendapat waktu kunjungan.')
      return
    }
    setSaving(true)
    setError('')
    const controller = new AbortController()
    generation.current = controller
    try {
      let plan
      try {
        plan = await ai.generateItinerary(
          {
            totalDays: prefs.days,
            destinationIds: selected,
            preferences: planningPreferences(prefs),
            ...planningExtraContext(prefs),
          },
          { signal: controller.signal },
        )
      } catch (aiErr) {
        if (aiErr?.code !== 'UNAUTHORIZED') throw aiErr
        console.warn('Demo session local itinerary builder fallback:', aiErr.message)
      }
      if (controller.signal.aborted) return
      const itinerary = plan ? generatedItinerary(plan, prefs, selected) : buildItinerary({ prefs, selectIds: selected })
      const saved = await tripService.save(itinerary)
      if (!controller.signal.aborted) navigate(`/itinerary/${saved.id}`)
    } catch (cause) {
      if (!controller.signal.aborted) {
        retryAt.current = Date.now() + (cause.retryAfter || 0)
        setError(cause.message ?? 'Itinerary belum dapat disusun. Coba lagi.')
      }
    } finally {
      if (!controller.signal.aborted) setSaving(false)
    }
  }

  if (missingPrefs) {
    return (
      <div className="amber-glow-container min-h-[calc(100dvh-65px)] flex items-center justify-center py-16">
        <div className="shell max-w-xl">
          <EmptyState
            title="Isi rencana dulu sebelum melihat rekomendasi"
            message="Halaman ini membutuhkan kota keberangkatan dan minimal satu minat. Mulai dari penyusun rencana atau adaptive onboarding."
            action={<Button to="/onboarding" state={{ freshPlan: true }} variant="accent">Buka penyusun rencana</Button>}
          />
        </div>
      </div>
    )
  }

  return (
    <div className="amber-glow-container min-h-[calc(100dvh-65px)] py-10 lg:py-14">
      {/* Ambient Radial Glow Layers */}
      <div className="amber-radial-1 opacity-70" aria-hidden="true" />
      <div className="amber-radial-2 opacity-50" aria-hidden="true" />

      <div className="shell relative z-10">
        <div className="max-w-3xl">
          <p className="eyebrow">Rekomendasi</p>
          <h1 className="mt-4 font-display text-[2rem] leading-[1.08] tracking-[-0.025em] text-navy sm:text-[2.7rem]">
            {status === 'loading' ? 'AI sedang mencari destinasi untuk Anda' : `${scored.length} destinasi cocok dengan rencana Anda`}
          </h1>
          <p className="mt-4 text-[0.98rem] leading-relaxed text-body">
            Disusun dari {prefs.days} hari, anggaran {formatRupiah(prefs.budget)} untuk {prefs.travellers}{' '}
            orang, berangkat dari {prefs.origin}. Urutan dan alasan rekomendasi di bawah berasal dari AI.
          </p>
          {prefs.promptText ? (
            <p className="mt-2 rounded-input border border-line bg-ice px-3.5 py-2 text-xs italic text-navy">
              Berdasarkan ceritamu: &ldquo;{prefs.promptText}&rdquo;
            </p>
          ) : null}
        </div>

        <div className="mt-5 max-w-3xl">
          <Notice>
            {NOTICE.ai} {NOTICE.budget}
          </Notice>
        </div>

        <div className="mt-8 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={pickTop}
            disabled={status !== 'ready' || saving || !scored.length}
            className="pressable inline-flex min-h-[44px] items-center gap-2 rounded-btn border border-ocean/40 bg-paper px-4 text-[0.85rem] font-semibold text-ocean hover:bg-ice"
          >
            <Sparkles aria-hidden="true" className="h-4 w-4" strokeWidth={2} />
            Pilih tiga teratas (Pilih rekomendasi teratas)
          </button>
          <p className="text-[0.86rem] text-muted">
            {selected.length ? `${selected.length} destinasi dipilih` : 'Belum ada destinasi dipilih'}
          </p>
          <Button to="/onboarding" variant="ghost" size="sm" className="ml-auto">
            Ubah rencana
          </Button>
        </div>

        {status === 'loading' ? (
          <div className="mt-8">
            <p role="status" className="mb-4 text-body">Meminta rekomendasi ke AI...</p>
            <SkeletonGrid count={6} />
          </div>
        ) : status === 'ready' && !scored.length ? (
          <EmptyState title="Belum ada destinasi yang sesuai" message="Ubah minat atau tujuan perjalanan, lalu minta rekomendasi lagi." action={<Button to="/rencana">Ubah rencana</Button>} />
        ) : (
          <ul className="mt-8 space-y-5">
            {scored.map((item, index) => {
              const { destination } = item
              const active = selected.includes(destination.id)
              return (
                <li
                  key={destination.id}
                  className={`overflow-hidden rounded-panel border bg-paper transition-[border-color,box-shadow] duration-180 ease-natural ${
                    active
                      ? 'border-ocean shadow-soft'
                      : 'border-line hover:border-sky'
                  }`}
                >
                  <div className="grid gap-0 sm:grid-cols-[15rem_1fr]">
                    <div className="p-2 pb-0 sm:pb-2 sm:pr-0">
                      <Photo
                        src={destination.photo}
                        alt={destination.alt}
                        sizes="(min-width: 640px) 232px, 92vw"
                        ratio="aspect-[4/3] sm:aspect-auto sm:h-full"
                        radius="card"
                        zoom
                      />
                    </div>
                    <div className="p-5 sm:p-6">
                      <div className="flex flex-wrap items-center gap-2 text-[0.72rem] font-bold uppercase tracking-[0.08em]">
                        <span className="text-ocean">Peringkat {index + 1}</span>
                        <span className="text-muted">{categoryLabel(destination.category)}</span>
                        <span className="text-muted">{destination.area}</span>
                      </div>
                      <h2 className="mt-2 font-display text-[1.4rem] leading-snug text-navy">
                        {destination.name}
                      </h2>
                      <p className="mt-1.5 text-[0.9rem] leading-relaxed text-body">
                        {destination.tagline}
                      </p>

                      <ul className="mt-4 space-y-1.5 text-[0.88rem] text-body">
                        {item.reasons.slice(0, 3).map((reason) => (
                          <li key={reason} className="flex gap-2">
                            <Check aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ocean" strokeWidth={2.5} />
                            <span>{reason}</span>
                          </li>
                        ))}
                      </ul>

                      {item.cautions.length ? (
                        <ul className="mt-3 space-y-1.5 rounded-control bg-subtle p-3 text-[0.84rem] text-body">
                          {item.cautions.slice(0, 2).map((caution) => (
                            <li key={caution}>{caution}</li>
                          ))}
                        </ul>
                      ) : null}

                      <dl className="mt-4 flex flex-wrap gap-x-8 gap-y-2 border-t border-line pt-3 text-[0.84rem]">
                        <div>
                          <dt className="text-muted">Estimasi per orang</dt>
                          <dd className="font-semibold text-navy">{formatRupiah(item.estimatedPerPerson)}</dd>
                        </div>
                        <div>
                          <dt className="text-muted">Total {prefs.travellers} orang</dt>
                          <dd className="font-semibold text-navy">{formatRupiah(item.estimatedTotal)}</dd>
                        </div>
                        <div>
                          <dt className="text-muted">Durasi ideal</dt>
                          <dd className="font-semibold text-navy">{destination.daysIdeal} hari</dd>
                        </div>
                      </dl>

                      <div className="mt-4">
                        <button
                          type="button"
                          onClick={() => toggle(destination.id)}
                          disabled={saving}
                          aria-pressed={active}
                          className={`pressable inline-flex min-h-[44px] items-center gap-2 rounded-btn border px-4 text-[0.85rem] font-semibold transition-all ${
                            active
                              ? 'border-ocean bg-ice text-ocean hover:bg-sky/20'
                              : 'border-line bg-paper text-ocean hover:border-ocean hover:bg-ice'
                          }`}
                        >
                          {active ? (
                            <>
                              <Check aria-hidden="true" className="h-4 w-4" strokeWidth={2.5} />
                              Dipilih
                            </>
                          ) : (
                            <>
                              <Plus aria-hidden="true" className="h-4 w-4" strokeWidth={2.5} />
                              Tambahkan ke itinerary
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>
        )}

        {error ? (
          <div className="mt-6">
            <InlineError>{error}</InlineError>
            {status === 'error' ? <Button variant="ghost" onClick={() => { if (Date.now() >= retryAt.current) setAttempt((n) => n + 1) }}>Coba rekomendasi lagi</Button> : null}
          </div>
        ) : null}

        <div className="sticky-bar sm:sticky bottom-0 z-20 mt-8 border-t border-line bg-paper py-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[0.88rem] text-body">
              {selected.length
                ? `${selected.length} destinasi akan disusun menjadi itinerary ${prefs.days} hari.`
                : 'Pilih destinasi yang ingin Anda masukkan ke itinerary.'}
            </p>
            <Button
              variant="accent"
              onClick={createItinerary}
              disabled={saving || selected.length === 0}
            >
              {saving ? 'Menyusun itinerary...' : 'Susun itinerary'}
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
