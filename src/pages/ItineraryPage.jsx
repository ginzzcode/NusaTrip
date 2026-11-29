import { useCallback, useEffect, useId, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Compass, FileDown, Save, SlidersHorizontal } from 'lucide-react'
import DepthCard from '../components/ui/DepthCard'
import Button from '../components/ui/Button'
import Notice from '../components/ui/Notice'
import { EmptyState, ErrorState } from '../components/ui/States'
import { Spinner } from '../components/ui/Skeleton'
import { useToast } from '../hooks/useToast'
import TimelineStop from '../components/itinerary/TimelineStop'
import ItineraryMap from '../components/itinerary/ItineraryMap'
import AssistantPanel from '../features/ai-assistant/AssistantPanel'
import { useAssistant } from '../features/ai-assistant/useAssistant'
import { assignTimelineSchedule, calibrateCostsToUserBudget, recalcCosts } from '../services/itineraryMock'
import { normalizeTransitGuide } from '../services/travelProcedureHelper'
import { removeStop } from '../services/aiMock'
import { tripService } from '../services/tripService'
import { destinationById, transportModes } from '../data/destinations'
import { estimateLeg } from '../data/routes'
import { NOTICE } from '../lib/config'
import { addDays, formatDate, formatDays, formatRupiah } from '../lib/format'

export default function ItineraryPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { push } = useToast()
  const editFormId = useId()
  const [state, setState] = useState({ status: 'loading', itinerary: null, error: '' })
  const [savedAt, setSavedAt] = useState(null)
  const [selectedStopId, setSelectedStopId] = useState('')
  const [activeStopFilter, setActiveStopFilter] = useState('all')
  const [editingPlan, setEditingPlan] = useState(false)
  const [planDraft, setPlanDraft] = useState(null)

  useEffect(() => {
    let active = true
    tripService
      .get(id)
      .then((trip) => {
        if (!active) return
        if (!trip) setState({ status: 'missing', itinerary: null, error: '' })
        else setState({ status: 'ready', itinerary: withDestinations(trip), error: '' })
      })
      .catch((cause) => {
        if (!active) return
        setState({ status: 'error', itinerary: null, error: cause.message ?? 'Gagal memuat itinerary.' })
      })
    return () => {
      active = false
    }
  }, [id])

  const setItinerary = useCallback((next) => {
    const normalized = withDestinations(next)
    const refreshed = { ...normalized, costs: recalcCosts(normalized) }
    setState((current) => ({ ...current, itinerary: refreshed }))
    return refreshed
  }, [])

  const persist = useCallback(
    async (next, message, options) => {
      try {
        const savedRecord = await tripService.save(next, options)
        setSavedAt(new Date())
        if (savedRecord?.remoteId && savedRecord.remoteId !== next.remoteId) {
          setState((current) =>
            current.itinerary
              ? { ...current, itinerary: { ...current.itinerary, remoteId: savedRecord.remoteId } }
              : current,
          )
        }
        if (message) push(message)
      } catch (cause) {
        push(cause.message ?? 'Perubahan gagal disimpan.', 'error')
      }
    },
    [push],
  )

  const itinerary = state.itinerary
  const assistant = useAssistant(itinerary ?? { stops: [] }, setItinerary, persist)

  if (state.status === 'loading') {
    return (
      <div className="flex min-h-[55vh] items-center justify-center py-20">
        <Spinner label="Memuat itinerary" />
      </div>
    )
  }

  if (state.status === 'missing') {
    return (
      <div className="mx-auto max-w-xl py-12">
        <EmptyState
          title="Itinerary tidak ditemukan"
          message="Tautan mungkin sudah tidak berlaku, atau data peramban dibersihkan. Anda bisa mulai menyusun rencana baru."
          action={
            <Button to="/onboarding" state={{ freshPlan: true }} variant="dark">
              Susun rencana baru
            </Button>
          }
        />
      </div>
    )
  }

  if (state.status === 'error') {
    return (
      <div className="mx-auto max-w-xl py-12">
        <ErrorState
          message={state.error}
          action={
            <Button onClick={() => navigate(0)} variant="outline">
              Coba muat ulang
            </Button>
          }
        />
      </div>
    )
  }

  const stopsWithDestination = itinerary.stops.map((stop) => ({
    ...stop,
    destination: resolveStopDestination(stop),
  }))

  const hasFilterMatch =
    activeStopFilter !== 'all' && stopsWithDestination.some((stop) => stop.id === activeStopFilter)
  const effectiveFilter = hasFilterMatch ? activeStopFilter : 'all'
  const visibleStops =
    effectiveFilter === 'all'
      ? stopsWithDestination
      : stopsWithDestination.filter((stop) => stop.id === effectiveFilter)

  const transportLabel =
    transportModes.find((m) => m.id === itinerary.prefs?.transport)?.label ||
    itinerary.prefs?.transport ||
    'Pesawat'

  return (
    <section
      className="page-view active"
      data-route="/itinerary/:id"
      data-access="protected"
      data-page-name="ItineraryDetailPage"
    >
      {/* SECTION HEADER */}
      <div className="section-header">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Link to="/perjalanan" className="btn btn-outline btn-sm no-print">
              <ArrowLeft aria-hidden="true" className="h-3.5 w-3.5" />
              <span>Semua perjalanan</span>
            </Link>
            <span className="badge">Protected · Itinerary #{String(itinerary.id).slice(0, 8)}</span>
            <span className={`badge ${itinerary.status !== 'draft' ? '' : 'badge-coffee'}`}>
              {itinerary.status !== 'draft' ? 'Tersimpan' : 'Draf'}
            </span>
            {savedAt ? (
              <span className="text-xs text-coffee">Diperbarui {savedAt.toLocaleTimeString('id-ID')}</span>
            ) : null}
          </div>

          <h1 className="section-title mt-3">{itinerary.title}</h1>
          <p className="muted mt-1">
            {formatDate(itinerary.startDate)} – {formatDate(itinerary.endDate)} · {formatDays(itinerary.totalDays)} ·
            berangkat dari {itinerary.prefs.origin || 'titik awal'}
          </p>
          {itinerary.planningSummary ? (
            <p className="mt-1.5 max-w-3xl text-sm text-coffee">{itinerary.planningSummary}</p>
          ) : null}
        </div>

        <div className="no-print flex flex-wrap gap-2.5">
          <button
            type="button"
            className="btn btn-ebony btn-sm"
            onClick={async () => {
              const updated = setItinerary({ ...itinerary, status: 'saved' })
              await persist(updated, 'Itinerary disimpan.')
            }}
          >
            <Save aria-hidden="true" className="h-3.5 w-3.5" />
            <span>Simpan perubahan</span>
          </button>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => {
              setPlanDraft({
                title: itinerary.title || '',
                origin: itinerary.prefs?.origin || '',
                startDate: itinerary.startDate || new Date().toISOString().slice(0, 10),
                travellers: Number(itinerary.prefs?.travellers) || 1,
                budget: Number(itinerary.prefs?.budget) || 0,
                transport: itinerary.prefs?.transport || 'pesawat',
              })
              setEditingPlan((prev) => !prev)
            }}
          >
            <SlidersHorizontal aria-hidden="true" className="h-3.5 w-3.5" />
            <span>Sunting detail rencana</span>
          </button>
          <Link to="/rekomendasi" className="btn btn-outline btn-sm">
            <Compass aria-hidden="true" className="h-3.5 w-3.5" />
            <span>Ganti destinasi</span>
          </Link>
          <button type="button" className="btn btn-dark btn-sm" onClick={() => window.print()}>
            <FileDown aria-hidden="true" className="h-3.5 w-3.5" />
            <span>Ekspor PDF</span>
          </button>
        </div>
      </div>

      {/* INLINE PLAN EDIT FORM */}
      {editingPlan && planDraft ? (
        <DepthCard className="mb-6">
          <form
            onSubmit={(event) => {
              event.preventDefault()
              const nextTravellers = Math.max(1, Math.min(50, Number(planDraft.travellers) || 1))
              const nextBudget = Math.max(0, Number(String(planDraft.budget).replace(/\D/g, '')) || 0)
              const nextStart = planDraft.startDate || itinerary.startDate
              const nextOrigin = planDraft.origin.trim()
              const nextTransport = planDraft.transport || 'pesawat'
              const next = structuredClone(itinerary)
              next.title = planDraft.title.trim() || itinerary.title
              next.startDate = nextStart
              next.endDate = addDays(nextStart, Math.max(1, next.totalDays) - 1)
              next.prefs = {
                ...next.prefs,
                origin: nextOrigin,
                travellers: nextTravellers,
                budget: nextBudget,
                transport: nextTransport,
              }
              const transportChanged = nextTransport !== (itinerary.prefs?.transport || 'pesawat')
              const originChanged = nextOrigin !== (itinerary.prefs?.origin || '')
              next.stops = next.stops.map((stop, idx) => {
                const updatedStop = {
                  ...stop,
                  ...(transportChanged && nextBudget === 0 ? { transportCost: undefined } : {}),
                  date: addDays(nextStart, (stop.startDay || 1) - 1),
                  travelIn:
                    idx === 0
                      ? {
                          ...stop.travelIn,
                          mode:
                            nextTransport === 'pribadi'
                              ? `Dari ${nextOrigin || 'titik awal'}, kendaraan pribadi (bensin & tol)`
                              : `Dari ${nextOrigin || 'titik awal'}, ${nextTransport}`,
                        }
                      : stop.travelIn,
                }
                if (idx === 0 && (transportChanged || originChanged)) {
                  updatedStop.transitGuide = normalizeTransitGuide(null, {
                    origin: nextOrigin,
                    stop: updatedStop,
                    transport: nextTransport,
                    travellers: nextTravellers,
                  })
                }
                return updatedStop
              })
              const calibrated = nextBudget > 0 ? calibrateCostsToUserBudget(next) : next
              const updated = setItinerary(calibrated)
              setEditingPlan(false)
              persist(updated, 'Detail rencana perjalanan diperbarui.')
            }}
            className="space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-cafe-noir">Ubah parameter perjalanan</h2>
              <button
                type="button"
                onClick={() => setEditingPlan(false)}
                className="text-xs font-semibold text-coffee hover:text-cafe-noir"
              >
                Tutup
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <div className="sm:col-span-2">
                <label htmlFor={`${editFormId}-title`} className="mb-1 block text-xs font-medium text-coffee">
                  Judul rencana
                </label>
                <input
                  id={`${editFormId}-title`}
                  type="text"
                  required
                  value={planDraft.title}
                  onChange={(e) => setPlanDraft((d) => ({ ...d, title: e.target.value }))}
                  className="input min-h-[40px] py-1.5 text-sm"
                />
              </div>
              <div>
                <label htmlFor={`${editFormId}-origin`} className="mb-1 block text-xs font-medium text-coffee">
                  Kota keberangkatan
                </label>
                <input
                  id={`${editFormId}-origin`}
                  type="text"
                  value={planDraft.origin}
                  onChange={(e) => setPlanDraft((d) => ({ ...d, origin: e.target.value }))}
                  placeholder="Contoh: Surabaya"
                  className="input min-h-[40px] py-1.5 text-sm"
                />
              </div>
              <div>
                <label htmlFor={`${editFormId}-start`} className="mb-1 block text-xs font-medium text-coffee">
                  Tanggal berangkat
                </label>
                <input
                  id={`${editFormId}-start`}
                  type="date"
                  value={planDraft.startDate}
                  onChange={(e) => setPlanDraft((d) => ({ ...d, startDate: e.target.value }))}
                  className="input min-h-[40px] py-1.5 text-sm"
                />
              </div>
              <div>
                <label htmlFor={`${editFormId}-travellers`} className="mb-1 block text-xs font-medium text-coffee">
                  Jumlah peserta
                </label>
                <input
                  id={`${editFormId}-travellers`}
                  type="number"
                  min="1"
                  max="50"
                  value={planDraft.travellers}
                  onChange={(e) => setPlanDraft((d) => ({ ...d, travellers: e.target.value }))}
                  className="input min-h-[40px] py-1.5 text-sm"
                />
              </div>
              <div>
                <label htmlFor={`${editFormId}-budget`} className="mb-1 block text-xs font-medium text-coffee">
                  Target anggaran total (Rp)
                </label>
                <input
                  id={`${editFormId}-budget`}
                  type="text"
                  inputMode="numeric"
                  value={planDraft.budget || ''}
                  onChange={(e) => setPlanDraft((d) => ({ ...d, budget: e.target.value.replace(/\D/g, '') }))}
                  placeholder="Contoh: 3000000"
                  className="input min-h-[40px] py-1.5 text-sm"
                />
              </div>
              <div>
                <label htmlFor={`${editFormId}-transport`} className="mb-1 block text-xs font-medium text-coffee">
                  Transportasi utama
                </label>
                <select
                  id={`${editFormId}-transport`}
                  value={planDraft.transport}
                  onChange={(e) => setPlanDraft((d) => ({ ...d, transport: e.target.value }))}
                  className="select min-h-[40px] py-1.5 text-sm"
                >
                  {transportModes.map((mode) => (
                    <option key={mode.id} value={mode.id}>
                      {mode.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button type="submit" className="btn btn-ebony btn-sm">
                Terapkan detail rencana
              </button>
              <button type="button" onClick={() => setEditingPlan(false)} className="btn btn-outline btn-sm">
                Batal
              </button>
            </div>
          </form>
        </DepthCard>
      ) : null}

      {/* 4 KPI SUMMARY CARDS */}
      <div className="mb-4 grid grid-cols-2 gap-2.5 sm:mb-6 sm:gap-4 lg:grid-cols-4">
        <DepthCard className="p-3 sm:p-[22px]">
          <small className="muted text-[11.5px] sm:text-[13.5px]">Estimasi Biaya</small>
          <h2 className="mt-0.5 text-base font-bold text-cafe-noir sm:mt-1 sm:text-xl">{formatRupiah(itinerary.costs.total)}</h2>
          <small className="text-[11px] text-coffee sm:text-xs">{formatRupiah(itinerary.costs.perPerson)} / orang</small>
        </DepthCard>
        <DepthCard className="p-3 sm:p-[22px]">
          <small className="muted text-[11.5px] sm:text-[13.5px]">Transportasi</small>
          <h2 className="mt-0.5 text-base font-bold text-cafe-noir sm:mt-1 sm:text-xl">{transportLabel}</h2>
          <small className="block truncate text-[11px] text-coffee sm:text-xs">
            {itinerary.transportAllocationNote
              ? `${itinerary.transportAllocationNote} · `
              : itinerary.prefs?.transport === 'pribadi'
                ? 'Est. bensin & tol · '
                : ''}
            {formatRupiah(itinerary.costs.transport)}
          </small>
        </DepthCard>
        <DepthCard className="p-3 sm:p-[22px]">
          <small className="muted text-[11.5px] sm:text-[13.5px]">Penginapan &amp; Kegiatan</small>
          <h2 className="mt-0.5 truncate text-base font-bold text-cafe-noir sm:mt-1 sm:text-xl">
            {stopsWithDestination[0]?.lodging || 'Penginapan Lokal'}
          </h2>
          <small className="text-[11px] text-coffee sm:text-xs">{formatRupiah(itinerary.costs.stayAndActivities)}</small>
        </DepthCard>
        <DepthCard className="p-3 sm:p-[22px]">
          <small className="muted text-[11.5px] sm:text-[13.5px]">Durasi &amp; Peserta</small>
          <h2 className="mt-0.5 text-base font-bold text-cafe-noir sm:mt-1 sm:text-xl">
            {itinerary.totalDays}H{Math.max(0, itinerary.totalDays - 1)}M · {itinerary.prefs.travellers} Orang
          </h2>
          <small className="block truncate text-[11px] text-coffee sm:text-xs">Dari {itinerary.prefs.origin || 'titik awal'}</small>
        </DepthCard>
      </div>

      {/* MAIN WORKSPACE: LEFT TIMELINE + RIGHT MAP & AI EDITOR */}
      <div className="grid gap-[22px] lg:grid-cols-[1.4fr_1fr] items-start">
        <DepthCard>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-cafe-noir">Linimasa hari</h2>

            {stopsWithDestination.length > 1 ? (
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter destinasi linimasa">
                <button
                  type="button"
                  onClick={() => setActiveStopFilter('all')}
                  className={`chip ${effectiveFilter === 'all' ? 'active' : ''}`}
                >
                  Semua ({stopsWithDestination.length})
                </button>
                {stopsWithDestination.map((stop, idx) => (
                  <button
                    key={stop.id}
                    type="button"
                    onClick={() => {
                      setActiveStopFilter(stop.id)
                      setSelectedStopId(stop.id)
                    }}
                    className={`chip ${effectiveFilter === stop.id ? 'active' : ''}`}
                  >
                    {idx + 1}. {stop.name}
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          <ol>
            {visibleStops.map((stop) => {
              const stopIndex = stopsWithDestination.findIndex((item) => item.id === stop.id)
              return (
                <TimelineStop
                  key={stop.id}
                  stop={stop}
                  index={stopIndex}
                  total={itinerary.stops.length}
                  isLast={stopIndex === stopsWithDestination.length - 1}
                  editable
                  isSelected={selectedStopId === stop.id}
                  onSelectOnMap={(stopId) => {
                    setSelectedStopId(stopId)
                    document.getElementById('judul-peta')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
                  }}
                  onUpdateStop={(stopId, patch, toastMessage) => {
                    const next = structuredClone(itinerary)
                    next.stops = next.stops.map((s) => (s.id === stopId ? { ...s, ...patch } : s))
                    const updated = setItinerary(next)
                    persist(updated, toastMessage || 'Rencana harian diperbarui.')
                  }}
                  onRemove={(stopId) => {
                    const next = setItinerary(removeStop(itinerary, stopId))
                    persist(next, 'Destinasi dihapus dari rute.')
                  }}
                  onToggle={(stopId) => {
                    const target = itinerary.stops.findIndex((item) => item.id === stopId)
                    const nextIndex = (target + 1) % itinerary.stops.length
                    const next = structuredClone(itinerary)
                    const [moved] = next.stops.splice(target, 1)
                    next.stops.splice(nextIndex, 0, moved)
                    let cursor = 0
                    next.stops = next.stops.map((s, idx) => {
                      const len = Math.max(1, (s.endDay || 1) - (s.startDay || 1) + 1)
                      const startDay = cursor + 1
                      cursor += len
                      const prev = idx > 0 ? next.stops[idx - 1] : null
                      const travelIn = prev
                        ? estimateLeg(prev.destinationId, s.destinationId)
                        : { hours: 2.5, mode: `Dari ${next.prefs?.origin || 'titik awal'}, ${next.prefs?.transport || 'pesawat'}` }
                      return {
                        ...s,
                        startDay,
                        endDay: cursor,
                        date: next.startDate ? addDays(next.startDate, startDay - 1) : s.date,
                        travelIn,
                      }
                    })
                    const updated = setItinerary(next)
                    persist(updated, 'Urutan destinasi diperbarui.')
                  }}
                />
              )
            })}
          </ol>

          <div className="mt-4">
            <Notice>
              {Number(itinerary.prefs?.budget) > 0
                ? `Alokasi rencana diselaraskan dengan target anggaran ${formatRupiah(itinerary.prefs.budget)}. ${NOTICE.budget}`
                : `${NOTICE.budget} Rincian ini belum termasuk tiket antarpulau yang dipesan terpisah.`}
            </Notice>
          </div>
        </DepthCard>

        <div className="flex flex-col gap-[18px]">
          <DepthCard>
            <ItineraryMap
              stops={stopsWithDestination}
              origin={itinerary.prefs?.origin || ''}
              preferredTransport={itinerary.prefs?.transport || 'sewa'}
              selectedStopId={selectedStopId}
              onSelectStop={setSelectedStopId}
            />
          </DepthCard>

          <DepthCard variant="cream">
            {assistant.error && !itinerary ? null : (
              <AssistantPanel
                itinerary={itinerary}
                assistant={assistant}
                onChange={(next) => {
                  const updated = setItinerary(next)
                  persist(updated, 'Itinerary diperbarui.')
                }}
                onNotice={(message) => push(message)}
              />
            )}

            <details className="mt-4 border-t border-grullo/35 pt-3">
              <summary className="cursor-pointer select-none text-xs font-bold text-cafe-noir">
                Riwayat perubahan ({itinerary.revisions?.length || 0})
              </summary>
              {itinerary.revisions?.length ? (
                <ol className="mt-2 max-h-[140px] space-y-1.5 overflow-y-auto pr-1 text-xs">
                  {[...itinerary.revisions].reverse().map((revision) => (
                    <li key={revision.id} className="rounded-[12px] border border-grullo/35 bg-white p-2.5">
                      <p className="font-semibold text-cafe-noir">{revision.instruction}</p>
                      <p className="text-coffee">
                        {new Date(revision.at).toLocaleString('id-ID', {
                          day: 'numeric',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                        {' · '}
                        {revision.changes.length} penyesuaian
                      </p>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="mt-1.5 text-xs text-coffee">
                  Belum ada perubahan. Setiap permintaan yang Anda terapkan akan tercatat di sini.
                </p>
              )}
            </details>
          </DepthCard>
        </div>
      </div>
    </section>
  )
}

function resolveStopDestination(stop) {
  const base = destinationById[stop?.destinationId] || null
  if (!stop?.isCustomDestination && !stop?.customCoordinates) return base
  return {
    ...(base || {}),
    id: stop.destinationId,
    name: stop.name || base?.name,
    area: stop.area || stop.name || base?.area,
    province: stop.province || base?.province || 'Indonesia',
    coordinates: stop.customCoordinates || base?.coordinates,
    landmass: stop.landmass || base?.landmass,
  }
}

function withDestinations(trip) {
  const rawStops = trip.stops || []
  return {
    ...trip,
    stops: rawStops.map((stop, stopIdx) => {
      const destination = resolveStopDestination(stop)
      const dayCounters = new Map()
      const activities = (stop.activities ?? []).map((item) => {
        const relDay = Math.max(1, Number(item.day) || 1)
        const idx = dayCounters.get(relDay) || 0
        dayCounters.set(relDay, idx + 1)
        return assignTimelineSchedule(item, idx, destination, trip.prefs?.transport)
      })
      const nextStop = {
        ...stop,
        travelIn: stop.travelIn ?? { hours: 2, mode: 'Darat' },
        destination,
        lodging: stop.lodging ?? 'Penginapan lokal direkomendasikan',
        activities,
      }
      const legOrigin = stopIdx === 0
        ? trip.prefs?.origin || ''
        : rawStops[stopIdx - 1]?.area || rawStops[stopIdx - 1]?.name || ''
      nextStop.transitGuide = normalizeTransitGuide(stop.transitGuide, {
        origin: legOrigin,
        stop: nextStop,
        transport: stopIdx === 0 ? trip.prefs?.transport : nextStop.travelIn?.mode || trip.prefs?.transport,
        travellers: trip.prefs?.travellers || 1,
      })
      return nextStop
    }),
  }
}
