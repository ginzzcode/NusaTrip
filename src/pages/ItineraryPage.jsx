import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, CalendarDays, Compass, Download, Users, Wallet } from 'lucide-react'
import Button from '../components/ui/Button'
import Notice from '../components/ui/Notice'
import Photo from '../components/ui/Photo'
import { EmptyState, ErrorState } from '../components/ui/States'
import { Spinner } from '../components/ui/Skeleton'
import { useToast } from '../components/ui/Toast'
import TimelineStop from '../components/itinerary/TimelineStop'
import ItineraryMap from '../components/itinerary/ItineraryMap'
import AssistantPanel, { useAssistant } from '../features/ai-assistant/AssistantPanel'
import { assignTimelineSchedule, recalcCosts } from '../services/itineraryMock'
import { removeStop } from '../services/aiMock'
import { tripService } from '../services/tripService'
import { destinationById } from '../data/destinations'
import { NOTICE } from '../lib/config'
import { formatDate, formatDays, formatRupiah } from '../lib/format'

export default function ItineraryPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { push } = useToast()
  const [state, setState] = useState({ status: 'loading', itinerary: null, error: '' })
  const [savedAt, setSavedAt] = useState(null)
  const [selectedStopId, setSelectedStopId] = useState('')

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
    const refreshed = { ...next, costs: recalcCosts(next) }
    setState((current) => ({ ...current, itinerary: refreshed }))
    return refreshed
  }, [])

  const persist = useCallback(
    async (next, message, options) => {
      try {
        await tripService.save(next, options)
        setSavedAt(new Date())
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

  return (
    <div className="amber-glow-container min-h-[calc(100dvh-65px)] py-10 lg:py-14">
      {/* Ambient Radial Glow Layers */}
      <div className="amber-radial-1 opacity-60" aria-hidden="true" />
      <div className="amber-radial-2 opacity-50" aria-hidden="true" />

      <div className="shell relative z-10">
        <Link
          to="/perjalanan"
          className="link-subtle inline-flex min-h-[44px] items-center gap-2 text-[0.84rem] font-semibold text-body hover:text-ocean"
        >
          <ArrowLeft aria-hidden="true" className="h-4 w-4" strokeWidth={2} />
          Semua perjalanan
        </Link>

        <header className="mt-4 grid gap-8 border-b border-line pb-8 lg:grid-cols-[1.5fr_1fr] lg:items-end">
          <div>
            <p className="eyebrow">Timeline Rencana Lengkap</p>
            <h1 className="mt-3 font-display text-[2rem] leading-[1.08] tracking-[-0.025em] text-navy sm:text-[2.7rem]">
              {itinerary.title}
            </h1>
            <p className="mt-3 max-w-2xl text-[0.95rem] leading-relaxed text-body">
              {formatDate(itinerary.startDate)} sampai {formatDate(itinerary.endDate)} ·{' '}
              {formatDays(itinerary.totalDays)} · berangkat dari {itinerary.prefs.origin || 'titik awal'}
            </p>
            {itinerary.prefs?.promptText ? (
              <p className="mt-3 max-w-2xl rounded-input border border-line bg-ice px-3.5 py-2 text-xs italic text-navy">
                Disusun sesuai rencanamu: &ldquo;{itinerary.prefs.promptText}&rdquo;
              </p>
            ) : null}
          </div>

          <div className="flex flex-wrap gap-3 lg:justify-end">
            <Button
              variant="accent"
              onClick={async () => {
                await persist(itinerary, 'Itinerary disimpan.')
              }}
            >
              Simpan perubahan
            </Button>
            <Button variant="outline" to="/rekomendasi">
              <Compass aria-hidden="true" className="h-4 w-4" strokeWidth={2} />
              Ganti destinasi
            </Button>
            <Button variant="outline" onClick={() => window.print()}>
              <Download aria-hidden="true" className="h-4 w-4" strokeWidth={2} />
              Cetak atau simpan PDF
            </Button>
          </div>
        </header>

        {savedAt ? (
          <p className="mt-3 text-[0.8rem] text-muted">
            Terakhir disimpan {savedAt.toLocaleTimeString('id-ID')} di peramban ini.
          </p>
        ) : null}

        <div className="mt-8 grid gap-10 lg:grid-cols-[1.55fr_1fr] lg:gap-14">
          <div>
            <section className="grid gap-px overflow-hidden rounded-panel border border-line bg-line sm:grid-cols-3">
              <SummaryCell
                icon={Wallet}
                label="Total perkiraan"
                value={formatRupiah(itinerary.costs.total)}
                note={`${formatRupiah(itinerary.costs.perPerson)} per orang`}
              />
              <SummaryCell
                icon={Users}
                label="Peserta"
                value={`${itinerary.prefs.travellers} orang`}
                note={
                  Number(itinerary.prefs?.budget) > 0
                    ? `Target anggaran ${formatRupiah(itinerary.prefs.budget)}`
                    : 'Anggaran fleksibel'
                }
              />
              <SummaryCell
                icon={CalendarDays}
                label="Durasi"
                value={`${itinerary.totalDays} hari`}
                note={`${itinerary.stops.length} destinasi`}
              />
            </section>

            <h2 className="mt-10 font-sans text-[1.05rem] font-bold text-navy">Linimasa hari</h2>
            <ol className="mt-5">
              {stopsWithDestination.map((stop, index) => (
                <TimelineStop
                  key={stop.id}
                  stop={stop}
                  index={index}
                  total={itinerary.stops.length}
                  isLast={index === itinerary.stops.length - 1}
                  editable
                  isSelected={selectedStopId === stop.id}
                  onSelectOnMap={(stopId) => {
                    setSelectedStopId(stopId)
                    document.getElementById('judul-peta')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                  }}
                  onRemove={(stopId) => {
                    const next = setItinerary(removeStop(itinerary, stopId))
                    persist(next, 'Destinasi dihapus dari rute.')
                  }}
                  onToggle={(stopId) => {
                    const target = itinerary.stops.findIndex((item) => item.id === stopId)
                    const nextIndex = (target + 1) % itinerary.stops.length
                    const next = structuredClone(itinerary)
                    const [item] = next.stops.splice(target, 1)
                    next.stops.splice(nextIndex, 0, item)
                    setItinerary(next)
                    persist(next, 'Urutan destinasi diperbarui.')
                  }}
                />
              ))}
            </ol>

            <h2 className="mt-6 font-sans text-[1.05rem] font-bold text-navy">Rincian biaya</h2>
            <dl className="mt-4 divide-y divide-line overflow-hidden rounded-panel border border-line bg-paper">
              <CostRow label="Transportasi dan perpindahan antartitik" value={itinerary.costs.transport} />
              <CostRow label="Penginapan dan kegiatan" value={itinerary.costs.stayAndActivities} />
              <CostRow label="Total untuk seluruh peserta" value={itinerary.costs.total} strong />
              <CostRow label="Rata-rata per orang" value={itinerary.costs.perPerson} />
              {Number(itinerary.prefs?.budget) > 0 ? (
                <CostRow label="Target anggaran yang Anda tentukan" value={itinerary.prefs.budget} />
              ) : null}
            </dl>
            <div className="mt-4">
              <Notice>
                {Number(itinerary.prefs?.budget) > 0
                  ? `Alokasi rencana diselaraskan dengan target anggaran ${formatRupiah(itinerary.prefs.budget)}. ${NOTICE.budget}`
                  : `${NOTICE.budget} Rincian ini belum termasuk tiket antarpulau yang dipesan terpisah.`}
              </Notice>
            </div>
          </div>

          <div className="space-y-6">
            <ItineraryMap
              stops={stopsWithDestination}
              origin={itinerary.prefs?.origin || ''}
              preferredTransport={itinerary.prefs?.transport || 'sewa'}
              selectedStopId={selectedStopId}
              onSelectStop={setSelectedStopId}
            />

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

            <section className="rounded-panel border border-line bg-paper p-5 shadow-soft">
              <h2 className="font-sans text-[0.95rem] font-bold text-navy">Riwayat perubahan</h2>
              {itinerary.revisions?.length ? (
                <ol className="mt-3 space-y-3 text-[0.84rem]">
                  {[...itinerary.revisions].reverse().map((revision) => (
                    <li
                      key={revision.id}
                      className="rounded-input bg-subtle p-3"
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
                <p className="mt-2 text-[0.84rem] leading-relaxed text-muted">
                  Belum ada perubahan. Setiap permintaan yang Anda terapkan akan tercatat di sini.
                </p>
              )}
            </section>

            <Photo
              src={itinerary.stops[0] ? destinationById[itinerary.stops[0].destinationId]?.photo : ''}
              alt={itinerary.stops[0]?.name || destinationById[itinerary.stops[0]?.destinationId]?.alt || 'Destinasi'}
              ratio="aspect-[4/3]"
              sizes="(min-width: 1024px) 360px, 92vw"
              radius="panel"
              caption={`Suasana kawasan menuju ${itinerary.stops[0]?.name || 'destinasi utama'}.`}
            />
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
    <div className="bg-ice p-5">
      <p className="flex items-center gap-2 text-[0.74rem] font-bold uppercase tracking-[0.08em] text-body">
        <Icon aria-hidden="true" className="h-3.5 w-3.5 text-ocean" strokeWidth={2} />
        {label}
      </p>
      <p className="mt-2 font-display text-[1.35rem] leading-tight text-navy">{value}</p>
      <p className="mt-0.5 text-[0.8rem] text-body">{note}</p>
    </div>
  )
}

function CostRow({ label, value, strong = false }) {
  return (
    <div className={`flex items-baseline justify-between gap-4 px-5 py-3.5 ${strong ? 'bg-ice' : ''}`}>
      <dt className={`text-[0.88rem] ${strong ? 'font-bold text-navy' : 'text-body'}`}>{label}</dt>
      <dd className={`text-[0.92rem] ${strong ? 'font-display text-[1.1rem] text-ocean' : 'font-semibold text-navy'}`}>
        {formatRupiah(value)}
      </dd>
    </div>
  )
}
