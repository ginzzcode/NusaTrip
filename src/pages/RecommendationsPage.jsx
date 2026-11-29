import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Check, Plus, Sparkles } from 'lucide-react'
import DepthCard from '../components/ui/DepthCard'
import Button from '../components/ui/Button'
import Notice from '../components/ui/Notice'
import { EmptyState, InlineError } from '../components/ui/States'
import { SkeletonGrid } from '../components/ui/Skeleton'
import { estimateBudget, scoreDestinations } from '../services/recommendMock'
import { buildItinerary } from '../services/itineraryMock'
import { ai } from '../services/ai'
import {
  applyCustomDestinationToItinerary,
  buildAlignedPromptContext,
  generatedItinerary,
  planningPreferences,
  resolveNearestCatalogDestination,
  toCustomDestinationId,
} from '../services/aiPlanningAdapter'
import { destinationById } from '../data/destinations'
import { resolveOriginLocation } from '../data/originCoordinates'
import { tripService } from '../services/tripService'
import { NOTICE } from '../lib/config'
import { formatRupiah } from '../lib/format'
import { categoryLabel } from '../lib/labels'
import { responsivePhoto } from '../lib/responsivePhoto'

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

  const customTarget = !prefs.destinationId && prefs.destinationText?.trim() ? prefs.destinationText.trim() : ''
  const customTargetId = useMemo(() => (customTarget ? toCustomDestinationId(customTarget) : ''), [customTarget])
  const customAnchor = useMemo(() => (customTarget ? resolveNearestCatalogDestination(customTarget) : null), [customTarget])
  const customCoords = useMemo(() => (customTarget ? resolveOriginLocation(customTarget) : null), [customTarget])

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
      { preferences: planningPreferences(prefs), ...buildAlignedPromptContext(prefs) },
      { signal: controller.signal },
    )
      .then((result) => {
        if (controller.signal.aborted) return
        const items = result.recommendations.map((item) => {
          const catalogDest = destinationById[item.destinationId]
          if (!catalogDest && !(item.isCustom && item.name && item.province)) {
            throw new Error('Destinasi jawaban AI tidak dikenal.')
          }
          let destination = catalogDest
          if (!destination) {
            const loc = resolveOriginLocation(item.area || item.name)
            const anchor = resolveNearestCatalogDestination(item.area || item.name)
            destination = {
              id: item.destinationId,
              name: item.name,
              area: item.area || item.name,
              province: item.province,
              category: item.category || 'alam',
              tagline: item.tagline || item.explanation,
              daysIdeal: item.daysIdeal || prefs.days,
              budgetFrom: Number(item.estimatedCostPerPerson) || anchor.budgetFrom,
              photo: anchor.photo,
              alt: item.name,
              coordinates: loc ? { lat: loc.lat, lng: loc.lng } : anchor.coordinates,
              landmass: loc?.landmass || anchor.landmass,
              isCustom: true,
            }
          }
          const estimatedPerPerson = Number(item.estimatedCostPerPerson) > 0
            ? Number(item.estimatedCostPerPerson)
            : estimateBudget(destination, prefs.days, prefs.transport)
          return {
            destination,
            reasons: [item.explanation],
            cautions: [],
            estimatedPerPerson,
            estimatedTotal: estimatedPerPerson * prefs.travellers,
          }
        })
        setFetchState({ key: requestKey, status: 'ready', scored: items, error: '' })
        setSelected([])
      })
      .catch((cause) => {
        if (!controller.signal.aborted) {
          if (cause.code === 'UNAUTHORIZED') {
            try {
              const fallbackItems = scoreDestinations(prefs)
              if (fallbackItems && fallbackItems.length > 0) {
                setFetchState({ key: requestKey, status: 'ready', scored: fallbackItems.slice(0, 6), error: '' })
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

  useEffect(() => () => generation.current?.abort(), [])

  const toggle = (id) => {
    setSelected((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]))
    setActionError('')
  }

  const pickTop = () => setSelected(scored.slice(0, Math.min(3, prefs.days)).map((item) => item.destination.id))

  const createItinerary = async (customIds = null, { overrideCatalog = false } = {}) => {
    const targetIds = Array.isArray(customIds) ? customIds : selected
    if (saving) return
    if (Date.now() < retryAt.current) return
    if (targetIds.length === 0) {
      setActionError('Pilih minimal satu destinasi untuk disusun menjadi itinerary.')
      return
    }
    if (targetIds.length > prefs.days) {
      setActionError('Pilih paling banyak satu destinasi per hari agar semua tujuan mendapat waktu kunjungan.')
      return
    }
    setSaving(true)
    setActionError('')
    const controller = new AbortController()
    generation.current = controller

    const hasCustomItemInSelection = targetIds.some((id) => !destinationById[id])
    const scoredById = new Map(scored.map((item) => [item.destination.id, item.destination]))
    const destinationSpecs = targetIds
      .filter((id) => !destinationById[id])
      .map((id) => {
        const picked = scoredById.get(id)
        const name = picked?.name || customTarget || id
        const area = picked?.area || customTarget || name
        const province = picked?.province || customCoords?.province
        return {
          id,
          name,
          ...(area ? { area } : {}),
          ...(province ? { province } : {}),
        }
      })

    const effectivePrefs =
      overrideCatalog || (customTarget && targetIds.length > 1 && !hasCustomItemInSelection)
        ? { ...prefs, destinationText: '', destinationId: targetIds.length === 1 && destinationById[targetIds[0]] ? targetIds[0] : '' }
        : prefs
    const customLoc = !effectivePrefs.destinationId && effectivePrefs.destinationText ? customCoords : null
    try {
      let plan
      try {
        plan = await ai.generateItinerary(
          {
            totalDays: effectivePrefs.days,
            destinationIds: targetIds,
            ...(destinationSpecs.length ? { destinationSpecs } : {}),
            preferences: planningPreferences(effectivePrefs),
            ...buildAlignedPromptContext(effectivePrefs),
          },
          { signal: controller.signal },
        )
      } catch (aiErr) {
        if (aiErr?.code !== 'UNAUTHORIZED') throw aiErr
      }
      if (controller.signal.aborted) return
      let itinerary
      if (plan) {
        itinerary = generatedItinerary(plan, effectivePrefs, targetIds, customLoc)
      } else {
        const fallbackSelectIds = targetIds.map((id) =>
          destinationById[id]
            ? id
            : resolveNearestCatalogDestination(scoredById.get(id)?.name || customTarget || id).id,
        )
        itinerary = applyCustomDestinationToItinerary(
          buildItinerary({ prefs: effectivePrefs, selectIds: fallbackSelectIds }),
          effectivePrefs,
          customLoc,
        )
      }
      const saved = await tripService.save(itinerary)
      if (!controller.signal.aborted) navigate(`/itinerary/${saved.id}`)
    } catch (cause) {
      if (!controller.signal.aborted) {
        retryAt.current = Date.now() + (cause.retryAfter || 0)
        setActionError(cause.message ?? 'Itinerary belum dapat disusun. Coba lagi.')
      }
    } finally {
      if (!controller.signal.aborted) setSaving(false)
    }
  }

  if (missingPrefs) {
    return (
      <section className="page-view active" data-route="/rekomendasi" data-access="protected">
        <div className="mx-auto max-w-xl py-8">
          <EmptyState
            title="Isi rencana dulu sebelum melihat rekomendasi"
            message="Halaman ini membutuhkan kota keberangkatan dan minimal satu minat. Mulai dari penyusun rencana atau adaptive onboarding."
            action={
              <Button to="/onboarding" state={{ freshPlan: true }} variant="dark">
                Buka penyusun rencana
              </Button>
            }
          />
        </div>
      </section>
    )
  }

  return (
    <section
      className="page-view active"
      data-route="/rekomendasi"
      data-access="protected"
      data-page-name="RecommendationsPage"
    >
      <div className="section-header">
        <div>
          <span className="badge">Protected · AI Recommendations</span>
          <h1 className="section-title mt-2">
            Rekomendasi Destinasi <span>Terbaik Untukmu</span>
          </h1>
          <p className="muted mt-1">
            Disusun untuk {prefs.days} hari, anggaran {formatRupiah(prefs.budget)} ({prefs.travellers} orang) dari {prefs.origin}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={pickTop}
            disabled={status !== 'ready' || saving || !scored.length}
            className="btn btn-outline btn-sm"
          >
            <Sparkles aria-hidden="true" className="h-3.5 w-3.5 text-ebony" />
            <span>Pilih 3 Teratas</span>
          </button>
          <button
            type="button"
            onClick={() => createItinerary()}
            disabled={saving || selected.length === 0}
            className="btn btn-dark"
          >
            {saving ? 'Menyusun itinerary...' : `Susun Itinerary (${selected.length})`}
          </button>
        </div>
      </div>

      <div className="mb-6">
        <Notice>
          {NOTICE.ai} {NOTICE.budget}
        </Notice>
      </div>

      {status === 'loading' ? (
        <div>
          <p role="status" className="mb-4 text-sm font-medium text-coffee">
            Meminta rekomendasi ke AI...
          </p>
          <SkeletonGrid count={3} />
        </div>
      ) : status === 'ready' && !scored.length && !customTarget ? (
        <EmptyState
          title="Belum ada destinasi yang sesuai"
          message="Ubah minat atau tujuan perjalanan, lalu minta rekomendasi lagi."
          action={<Button to="/rencana" variant="dark">Ubah rencana</Button>}
        />
      ) : (
        <div className="space-y-8">
          {customTarget &&
          customAnchor &&
          !scored.some(
            (item) =>
              item.destination.id === customTargetId ||
              item.destination.name.toLowerCase() === customTarget.toLowerCase(),
          ) ? (
            <div>
              <DepthCard
                as="article"
                reveal
                style={{ border: '2px solid var(--ebony)' }}
                className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="badge">Tujuan Pilihanmu (Kustom)</span>
                    <span className="badge badge-coffee">{customCoords?.province || 'Indonesia'}</span>
                  </div>
                  <h2 className="text-2xl font-bold text-cafe-noir">{customTarget}</h2>
                  <p className="muted max-w-2xl text-sm">
                    Itinerary akan disusun penuh di <strong>{customTarget}</strong> sesuai permintaanmu
                    {prefs.transport === 'pribadi' ? ' dengan estimasi biaya perjalanan/bensin kendaraan pribadi' : ''}.
                  </p>
                </div>
                <div className="shrink-0">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => createItinerary([customTargetId], { overrideCatalog: false })}
                    className="btn btn-dark"
                  >
                    {saving ? 'Menyusun...' : `Susun Itinerary ${customTarget} →`}
                  </button>
                </div>
              </DepthCard>
            </div>
          ) : null}

          {scored.length ? (
            <div>
              {customTarget &&
              !scored.some(
                (item) =>
                  item.destination.id === customTargetId ||
                  item.destination.name.toLowerCase() === customTarget.toLowerCase(),
              ) ? (
                <h2 className="mb-3 text-base font-bold text-cafe-noir">
                  Atau jelajahi alternatif rekomendasi AI
                </h2>
              ) : null}
              <div className="grid-3">
                {scored.map((item, index) => {
                  const { destination } = item
                  const active = selected.includes(destination.id)
                  const matchScore = Math.max(76, 98 - index * 5)
                  return (
                    <DepthCard
                      key={destination.id}
                      as="article"
                      reveal
                      className="flex flex-col justify-between"
                      style={active ? { border: '2px solid var(--ebony)' } : undefined}
                    >
                      <div>
                        <div className="mb-2.5 flex items-center justify-between gap-2">
                          <span className={`badge ${index === 0 ? '' : 'badge-coffee'}`}>
                            #{index + 1}{' '}
                            {index === 0
                              ? `Paling Cocok (${matchScore}%)`
                              : `${destination.isCustom ? 'Rekomendasi Kustom' : 'Alternatif'} ${categoryLabel(destination.category)} (${matchScore}%)`}
                          </span>
                          <input
                            type="checkbox"
                            checked={active}
                            onChange={() => toggle(destination.id)}
                            aria-label={`Pilih ${destination.name}`}
                            className="h-4 w-4 accent-ebony"
                          />
                        </div>

                        <div className="dest-photo">
                          <img
                            src={destination.photo}
                            {...responsivePhoto(destination.photo, '(min-width: 980px) 340px, 90vw')}
                            alt={destination.alt}
                            loading="lazy"
                          />
                          <span className="badge">{destination.province}</span>
                        </div>

                        <h2 className="text-xl font-bold text-cafe-noir">{destination.name}</h2>
                        <p className="muted my-2">
                          <strong>Alasan AI:</strong> {item.reasons[0]}
                        </p>

                        <div className="card-cream mb-3.5 p-3 text-[13px]">
                          <div>
                            Estimasi Biaya: <strong>{formatRupiah(item.estimatedTotal)}</strong>{' '}
                            <span className="text-xs text-coffee">({formatRupiah(item.estimatedPerPerson)} / org)</span>
                          </div>
                          <div>
                            Durasi Ideal: <strong>{destination.daysIdeal} Hari</strong>
                          </div>
                        </div>
                      </div>

                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => toggle(destination.id)}
                          aria-pressed={active}
                          className={`btn btn-sm flex-1 ${active ? 'btn-ebony' : 'btn-outline'}`}
                        >
                          {active ? (
                            <>
                              <Check aria-hidden="true" className="h-3.5 w-3.5" />
                              <span>Dipilih</span>
                            </>
                          ) : (
                            <>
                              <Plus aria-hidden="true" className="h-3.5 w-3.5" />
                              <span>Pilih Destinasi</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() =>
                            createItinerary([destination.id], { overrideCatalog: Boolean(customTarget && !destination.isCustom) })
                          }
                          className="btn btn-dark btn-sm"
                        >
                          Susun →
                        </button>
                      </div>
                    </DepthCard>
                  )
                })}
              </div>
            </div>
          ) : null}
        </div>
      )}

      {error ? (
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <InlineError>{error}</InlineError>
          {status === 'error' ? (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                if (Date.now() >= retryAt.current) setAttempt((n) => n + 1)
              }}
            >
              Coba rekomendasi lagi
            </Button>
          ) : null}
        </div>
      ) : null}
    </section>
  )
}
