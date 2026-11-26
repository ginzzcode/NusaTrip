import { useCallback, useEffect, useId, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, CalendarDays, Compass, Download, Navigation, SlidersHorizontal, Users, Wallet } from 'lucide-react'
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
            current.itinerary ? { ...current, itinerary: { ...current.itinerary, remoteId: savedRecord.remoteId } } : current,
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
      <div className="amber-glow-container min-h-[calc(100dvh-65px)] flex items-center justify-center py-20">
        <Spinner label="Memuat itinerary" />
      </div>
    )
  }

  if (state.status === 'missing') {
    return (
      <div className="amber-glow-container min-h-[calc(100dvh-65px)] flex items-center justify-center py-16">
        <div className="shell max-w-xl">
          <EmptyState
            title="Itinerary tidak ditemukan"
            message="Tautan mungkin sudah tidak berlaku, atau data peramban dibersihkan. Anda bisa mulai menyusun rencana baru."
            action={<Button to="/onboarding" state={{ freshPlan: true }} variant="amber">Susun rencana baru</Button>}
          />
        </div>
      </div>
    )
  }

  if (state.status === 'error') {
    return (
      <div className="amber-glow-container min-h-[calc(100dvh-65px)] flex items-center justify-center py-16">
        <div className="shell max-w-xl">
          <ErrorState
            message={state.error}
            action={<Button onClick={() => navigate(0)} variant="outline">Coba muat ulang</Button>}
          />
        </div>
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

  return (
    <div className="amber-glow-container min-h-[calc(100dvh-65px)] py-3 lg:py-4">
      {/* Ambient Radial Glow Layers */}
      <div className="amber-radial-1 opacity-60" aria-hidden="true" />
      <div className="amber-radial-2 opacity-50" aria-hidden="true" />

      <div className="relative z-10 mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-7">
        <header className="rounded-panel border border-line bg-paper/90 px-4 py-3 shadow-soft backdrop-blur">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line/70 pb-2 text-xs">
            <div className="flex flex-wrap items-center gap-3">
              <Link
                to="/perjalanan"
                className="link-subtle inline-flex min-h-[32px] items-center gap-1.5 font-semibold text-body hover:text-ocean"
              >
                <ArrowLeft aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={2} />
                Semua perjalanan
              </Link>
              <span className="rounded-pill border border-ocean/35 bg-ice px-2.5 py-0.5 text-[0.66rem] font-bold uppercase tracking-wider text-ocean">
                Dashboard Perjalanan
              </span>
              <span
                className={`rounded-pill border px-2.5 py-0.5 text-[0.66rem] font-semibold ${
                  itinerary.status !== 'draft'
                    ? 'border-success/40 bg-success-soft text-success'
                    : 'border-line bg-subtle text-muted'
                }`}
              >
                {itinerary.status !== 'draft' ? 'Tersimpan' : 'Draf'}
              </span>
            </div>
            {savedAt ? (
              <p className="text-[0.74rem] text-muted">
                Diperbarui {savedAt.toLocaleTimeString('id-ID')}
              </p>
            ) : null}
          </div>

          <div className="mt-2.5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="min-w-0 flex-1">
              <h1 className="font-display text-[1.35rem] leading-tight tracking-[-0.02em] text-navy sm:text-[1.65rem]">
                {itinerary.title}
              </h1>
              <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[0.8rem] text-body">
                <span>
                  {formatDate(itinerary.startDate)} – {formatDate(itinerary.endDate)}
                </span>
                <span aria-hidden="true" className="text-muted">·</span>
                <span>{formatDays(itinerary.totalDays)}</span>
                <span aria-hidden="true" className="text-muted">·</span>
                <span>berangkat dari {itinerary.prefs.origin || 'titik awal'}</span>
              </p>
              {itinerary.prefs?.promptText ? (
                <p className="mt-1.5 inline-block max-w-full truncate rounded-control border border-line bg-ice px-2.5 py-0.5 text-[0.72rem] italic text-navy" title={itinerary.prefs.promptText}>
                  &ldquo;{itinerary.prefs.promptText}&rdquo;
                </p>
              ) : null}
            </div>

            <div className="flex shrink-0 flex-wrap gap-2 lg:justify-end">
              <Button
                variant="accent"
                size="sm"
                onClick={async () => {
                  const updated = setItinerary({ ...itinerary, status: 'saved' })
                  await persist(updated, 'Itinerary disimpan.')
                }}
              >
                Simpan perubahan
              </Button>
              <Button
                variant="outline"
                size="sm"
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
                <SlidersHorizontal aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={2} />
                Sunting detail rencana
              </Button>
              <Button variant="outline" size="sm" to="/rekomendasi">
                <Compass aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={2} />
                Ganti destinasi
              </Button>
              <Button variant="outline" size="sm" onClick={() => window.print()}>
                <Download aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={2} />
                Cetak atau simpan PDF
              </Button>
            </div>
          </div>
        </header>

        {editingPlan && planDraft ? (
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
              next.stops = next.stops.map((stop, idx) => ({
                ...stop,
                date: addDays(nextStart, (stop.startDay || 1) - 1),
                travelIn:
                  idx === 0
                    ? { ...stop.travelIn, mode: `Dari ${nextOrigin || 'titik awal'}, ${nextTransport}` }
                    : stop.travelIn,
              }))
              const calibrated = nextBudget > 0 ? calibrateCostsToUserBudget(next) : next
              const updated = setItinerary(calibrated)
              setEditingPlan(false)
              persist(updated, 'Detail rencana perjalanan diperbarui.')
            }}
            className="mt-6 rounded-panel border border-ocean/45 bg-paper p-5 shadow-soft sm:p-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-sans text-[0.95rem] font-bold text-navy">Ubah parameter perjalanan</h2>
              <button
                type="button"
                onClick={() => setEditingPlan(false)}
                className="text-xs text-muted hover:text-navy"
              >
                Tutup
              </button>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <div className="sm:col-span-2 lg:col-span-2">
                <label htmlFor={`${editFormId}-title`} className="mb-1 block text-xs text-muted">
                  Judul rencana
                </label>
                <input
                  id={`${editFormId}-title`}
                  type="text"
                  required
                  value={planDraft.title}
                  onChange={(e) => setPlanDraft((d) => ({ ...d, title: e.target.value }))}
                  className="field min-h-[40px] py-1.5 text-sm"
                />
              </div>
              <div>
                <label htmlFor={`${editFormId}-origin`} className="mb-1 block text-xs text-muted">
                  Kota keberangkatan
                </label>
                <input
                  id={`${editFormId}-origin`}
                  type="text"
                  value={planDraft.origin}
                  onChange={(e) => setPlanDraft((d) => ({ ...d, origin: e.target.value }))}
                  placeholder="Contoh: Surabaya"
                  className="field min-h-[40px] py-1.5 text-sm"
                />
              </div>
              <div>
                <label htmlFor={`${editFormId}-start`} className="mb-1 block text-xs text-muted">
                  Tanggal berangkat
                </label>
                <input
                  id={`${editFormId}-start`}
                  type="date"
                  value={planDraft.startDate}
                  onChange={(e) => setPlanDraft((d) => ({ ...d, startDate: e.target.value }))}
                  className="field min-h-[40px] py-1.5 text-sm"
                />
              </div>
              <div>
                <label htmlFor={`${editFormId}-travellers`} className="mb-1 block text-xs text-muted">
                  Jumlah peserta
                </label>
                <input
                  id={`${editFormId}-travellers`}
                  type="number"
                  min="1"
                  max="50"
                  value={planDraft.travellers}
                  onChange={(e) => setPlanDraft((d) => ({ ...d, travellers: e.target.value }))}
                  className="field min-h-[40px] py-1.5 text-sm"
                />
              </div>
              <div>
                <label htmlFor={`${editFormId}-budget`} className="mb-1 block text-xs text-muted">
                  Target anggaran total (Rp)
                </label>
                <input
                  id={`${editFormId}-budget`}
                  type="text"
                  inputMode="numeric"
                  value={planDraft.budget || ''}
                  onChange={(e) => setPlanDraft((d) => ({ ...d, budget: e.target.value.replace(/\D/g, '') }))}
                  placeholder="Contoh: 3000000"
                  className="field min-h-[40px] py-1.5 text-sm"
                />
              </div>
              <div>
                <label htmlFor={`${editFormId}-transport`} className="mb-1 block text-xs text-muted">
                  Transportasi utama
                </label>
                <select
                  id={`${editFormId}-transport`}
                  value={planDraft.transport}
                  onChange={(e) => setPlanDraft((d) => ({ ...d, transport: e.target.value }))}
                  className="field min-h-[40px] py-1.5 text-sm"
                >
                  {transportModes.map((mode) => (
                    <option key={mode.id} value={mode.id}>
                      {mode.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button type="submit" variant="outline">
                Terapkan detail rencana
              </Button>
              <Button type="button" variant="ghost" onClick={() => setEditingPlan(false)}>
                Batal
              </Button>
            </div>
          </form>
        ) : null}

        <section
          aria-label="Ringkasan anggaran dan perjalanan"
          className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5"
        >
          <SummaryCell
            icon={Wallet}
            label="Total perkiraan"
            value={formatRupiah(itinerary.costs.total)}
            note={`${formatRupiah(itinerary.costs.perPerson)} / orang`}
          />
          <SummaryCell
            icon={Navigation}
            label="Transportasi"
            value={formatRupiah(itinerary.costs.transport)}
            note={`Moda: ${transportModes.find((m) => m.id === itinerary.prefs?.transport)?.label || itinerary.prefs?.transport || 'Pesawat'}`}
          />
          <SummaryCell
            icon={Compass}
            label="Inap & kegiatan"
            value={formatRupiah(itinerary.costs.stayAndActivities)}
            note={`${itinerary.stops.length} area persinggahan`}
          />
          <SummaryCell
            icon={Users}
            label="Peserta & target"
            value={`${itinerary.prefs.travellers} orang`}
            note={
              Number(itinerary.prefs?.budget) > 0
                ? `Target ${formatRupiah(itinerary.prefs.budget)}`
                : 'Anggaran fleksibel'
            }
          />
          <SummaryCell
            icon={CalendarDays}
            label="Durasi rute"
            value={`${itinerary.totalDays} hari`}
            note={`Dari ${itinerary.prefs.origin || 'titik awal'}`}
          />
        </section>

        <div className="mt-3 grid gap-3 lg:grid-cols-[1.06fr_1fr] xl:h-[calc(100dvh-205px)] xl:min-h-[600px] xl:max-h-[760px] xl:grid-cols-[1.06fr_1.12fr_0.92fr] xl:items-stretch">
          {/* PANEL 1: Linimasa Hari */}
          <div className="flex min-h-0 flex-col overflow-hidden rounded-panel border border-line bg-paper/90 shadow-soft">
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-line bg-subtle/75 px-3.5 py-2.5">
              <h2 className="font-sans text-[0.94rem] font-bold text-navy">Linimasa hari</h2>
              {stopsWithDestination.length > 1 ? (
                <div className="flex flex-wrap gap-1" role="group" aria-label="Filter destinasi linimasa">
                  <button
                    type="button"
                    onClick={() => setActiveStopFilter('all')}
                    className={`rounded-pill border px-2.5 py-0.5 text-[0.7rem] font-semibold transition-colors ${
                      effectiveFilter === 'all'
                        ? 'border-ocean bg-ice text-ocean'
                        : 'border-line bg-paper text-muted hover:border-ocean hover:text-navy'
                    }`}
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
                      className={`rounded-pill border px-2.5 py-0.5 text-[0.7rem] font-semibold transition-colors ${
                        effectiveFilter === stop.id
                          ? 'border-ocean bg-ice text-ocean'
                          : 'border-line bg-paper text-muted hover:border-ocean hover:text-navy'
                      }`}
                    >
                      {idx + 1}. {stop.name}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-3.5 py-3 lg:max-h-[600px] xl:max-h-none">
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
            </div>

            <details className="shrink-0 border-t border-line bg-subtle/40 px-3.5 py-2 text-[0.74rem]">
              <summary className="cursor-pointer select-none font-semibold text-ocean hover:underline">
                Catatan perencanaan &amp; target anggaran ({Number(itinerary.prefs?.budget) > 0 ? formatRupiah(itinerary.prefs.budget) : 'fleksibel'})
              </summary>
              <div className="mt-2">
                <Notice>
                  {Number(itinerary.prefs?.budget) > 0
                    ? `Alokasi rencana diselaraskan dengan target anggaran ${formatRupiah(itinerary.prefs.budget)}. ${NOTICE.budget}`
                    : `${NOTICE.budget} Rincian ini belum termasuk tiket antarpulau yang dipesan terpisah.`}
                </Notice>
              </div>
            </details>
          </div>

          {/* PANEL 2: Peta Rute & Petunjuk Jalan */}
          <div className="min-h-0 xl:overflow-y-auto xl:pr-0.5">
            <ItineraryMap
              stops={stopsWithDestination}
              origin={itinerary.prefs?.origin || ''}
              preferredTransport={itinerary.prefs?.transport || 'sewa'}
              selectedStopId={selectedStopId}
              onSelectStop={setSelectedStopId}
            />
          </div>

          {/* PANEL 3: Asisten AI & Kontrol Rute */}
          <div className="flex min-h-0 flex-col overflow-hidden rounded-panel border border-line bg-paper/90 shadow-soft lg:col-span-2 xl:col-span-1">
            <div className="flex shrink-0 items-center justify-between border-b border-line bg-subtle/75 px-3.5 py-2.5">
              <span className="font-sans text-[0.94rem] font-bold text-navy">Asisten AI &amp; Kontrol Rute</span>
              <span className="rounded-pill border border-ocean/30 bg-ice px-2 py-0.5 text-[0.66rem] font-semibold text-ocean">
                Editor Langsung
              </span>
            </div>

            <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto p-3">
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

              <details className="rounded-panel border border-line bg-paper px-3 py-2 shadow-hair">
                <summary className="cursor-pointer select-none font-sans text-[0.82rem] font-bold text-navy">
                  Riwayat perubahan ({itinerary.revisions?.length || 0})
                </summary>
                {itinerary.revisions?.length ? (
                  <ol className="mt-2 max-h-[140px] space-y-1.5 overflow-y-auto pr-1 text-[0.76rem]">
                    {[...itinerary.revisions].reverse().map((revision) => (
                      <li
                        key={revision.id}
                        className="rounded-input bg-subtle p-2"
                      >
                        <p className="font-semibold text-navy">{revision.instruction}</p>
                        <p className="text-muted">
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
                  <p className="mt-1.5 text-[0.76rem] leading-relaxed text-muted">
                    Belum ada perubahan. Setiap permintaan yang Anda terapkan akan tercatat di sini.
                  </p>
                )}
              </details>
            </div>
          </div>
        </div>
      </div>
    </div>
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
  return {
    ...trip,
    stops: trip.stops.map((stop) => {
      const destination = resolveStopDestination(stop)
      const dayCounters = new Map()
      const activities = (stop.activities ?? []).map((item) => {
        const relDay = Math.max(1, Number(item.day) || 1)
        const idx = dayCounters.get(relDay) || 0
        dayCounters.set(relDay, idx + 1)
        return assignTimelineSchedule(item, idx, destination)
      })
      return {
        ...stop,
        travelIn: stop.travelIn ?? { hours: 2, mode: 'Darat' },
        destination,
        lodging: stop.lodging ?? 'Penginapan lokal direkomendasikan',
        activities,
      }
    }),
  }
}

function SummaryCell({ icon: Icon, label, value, note }) {
  return (
    <div className="rounded-card border border-line bg-paper/90 px-3 py-2.5 shadow-hair">
      <p className="flex items-center gap-1.5 text-[0.68rem] font-bold uppercase tracking-[0.08em] text-muted">
        <Icon aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-ocean" strokeWidth={2} />
        <span className="truncate">{label}</span>
      </p>
      <p className="mt-1 truncate font-display text-[1.06rem] leading-tight text-navy sm:text-[1.16rem]" title={value}>
        {value}
      </p>
      <p className="mt-0.5 truncate text-[0.72rem] text-body" title={note}>
        {note}
      </p>
    </div>
  )
}
