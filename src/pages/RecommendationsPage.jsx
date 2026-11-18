import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Check, Plus, Sparkles } from 'lucide-react'
import Button from '../components/ui/Button'
import Notice from '../components/ui/Notice'
import Photo from '../components/ui/Photo'
import { EmptyState, InlineError } from '../components/ui/States'
import { SkeletonGrid } from '../components/ui/Skeleton'
import { buildItinerary } from '../services/itineraryMock'
import { scoreDestinations } from '../services/recommendMock'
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
      origin: params.get('asal') || draft.origin || '',
      destinationId: params.get('destinasi') || draft.destinationId || '',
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

  const [status, setStatus] = useState('loading')
  const [selected, setSelected] = useState([])
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const scored = useMemo(() => scoreDestinations(prefs), [prefs])

  useEffect(() => {
    setStatus('loading')
    const timer = window.setTimeout(() => setStatus('ready'), 420)
    return () => window.clearTimeout(timer)
  }, [params])

  const missingPrefs = !prefs.origin || !prefs.interests.length

  const toggle = (id) => {
    setSelected((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    )
    setError('')
  }

  const pickTop = () => setSelected(scored.slice(0, 3).map((item) => item.destination.id))

  const createItinerary = async () => {
    if (selected.length === 0) {
      setError('Pilih minimal satu destinasi untuk disusun menjadi itinerary.')
      return
    }
    setSaving(true)
    const itinerary = buildItinerary({ prefs, selectIds: selected })
    if (!itinerary) {
      setError('Itinerary gagal disusun. Coba pilih destinasi lain.')
      setSaving(false)
      return
    }
    itinerary.status = 'draft'
    try {
      await tripService.save(itinerary)
      navigate(`/itinerary/${itinerary.id}`)
    } catch (cause) {
      setError(cause.message ?? 'Gagal menyimpan itinerary di peramban.')
      setSaving(false)
    }
  }

  if (missingPrefs) {
    return (
      <div className="amber-glow-container min-h-[calc(100dvh-65px)] flex items-center justify-center py-16">
        <div className="shell max-w-xl">
          <EmptyState
            title="Isi rencana dulu sebelum melihat rekomendasi"
            message="Halaman ini membutuhkan kota keberangkatan dan minimal satu minat. Mulai dari penyusun rencana atau adaptive onboarding."
            action={<Button to="/onboarding" variant="amber">Buka penyusun rencana</Button>}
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
            {scored.length} destinasi cocok dengan rencana Anda
          </h1>
          <p className="mt-4 text-[0.98rem] leading-relaxed text-body">
            Disusun dari {prefs.days} hari, anggaran {formatRupiah(prefs.budget)} untuk {prefs.travellers}{' '}
            orang, berangkat dari {prefs.origin}. Setiap alasan di bawah dihitung dari aturan lokal,
            bukan dari model AI eksternal.
          </p>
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
            className="pressable inline-flex min-h-[44px] items-center gap-2 rounded-btn border border-ocean/40 bg-paper px-4 text-[0.85rem] font-semibold text-ocean hover:bg-ice"
          >
            <Sparkles aria-hidden="true" className="h-4 w-4" strokeWidth={2} />
            Pilih tiga teratas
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
            <SkeletonGrid count={6} />
          </div>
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
          </div>
        ) : null}

        <div className="sticky-bar sticky bottom-0 z-20 mt-8 border-t border-line bg-paper py-4">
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
