import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { CalendarDays, MapPin, Pencil, Trash2, Users } from 'lucide-react'
import Button from '../components/ui/Button'
import Photo from '../components/ui/Photo'
import { EmptyState, ErrorState } from '../components/ui/States'
import { SkeletonGrid } from '../components/ui/Skeleton'
import { useToast } from '../components/ui/Toast'
import { useTrips } from '../hooks/useTrips'
import { destinationById } from '../data/destinations'
import { formatDate, formatRupiah } from '../lib/format'

export default function MyTripsPage() {
  const { trips, status, error, remove, reload } = useTrips()
  const { push } = useToast()
  const navigate = useNavigate()
  const [confirmId, setConfirmId] = useState(null)

  const saved = trips.filter((trip) => trip.status !== 'draft')
  const drafts = trips.filter((trip) => trip.status === 'draft')

  return (
    <div className="amber-glow-container min-h-[calc(100dvh-65px)] py-10 lg:py-14">
      {/* Ambient Radial Glow Layers */}
      <div className="amber-radial-1 opacity-60" aria-hidden="true" />
      <div className="amber-radial-3 opacity-60" aria-hidden="true" />

      <div className="shell relative z-10">
        <header className="flex flex-col gap-6 border-b border-line pb-8 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <p className="eyebrow">Perjalanan saya</p>
            <h1 className="mt-4 font-display text-[2rem] leading-tight tracking-[-0.025em] text-navy sm:text-[2.6rem]">
              Semua rencana tersimpan di peramban ini
            </h1>
            <p className="mt-4 text-[0.96rem] leading-relaxed text-body">
              Itinerary Anda tersinkronisasi otomatis dengan akun NusaTrip dan penyimpanan lokal,
              sehingga dapat diakses kapan saja.
            </p>
          </div>
          <Button to="/onboarding" state={{ freshPlan: true }} variant={status === 'ready' && trips.length === 0 ? 'outline' : 'accent'}>
            Susun perjalanan baru
          </Button>
        </header>

        {status === 'loading' ? (
          <div className="mt-10">
            <SkeletonGrid count={3} />
          </div>
        ) : null}

        {status === 'error' ? (
          <div className="mt-10">
            <ErrorState
              body={error}
              action={
                <Button variant="outline" onClick={reload}>
                  Coba lagi
                </Button>
              }
            />
          </div>
        ) : null}

        {status === 'ready' && trips.length === 0 ? (
          <div className="mt-10">
            <EmptyState
              icon={MapPin}
              title="Belum ada perjalanan tersimpan"
              body="Susun rencana pertama Anda. Butuh sekitar satu menit, dan Anda tidak perlu menentukan destinasi di awal."
              action={<Button to="/rencana" state={{ freshPlan: true }} variant="accent">Mulai susun rencana</Button>}
            />
          </div>
        ) : null}

        {status === 'ready' && drafts.length ? (
          <Section title="Masih berupa draf" subtitle="Itinerary yang baru dibuat tetapi belum Anda tandai selesai.">
            <TripGrid
              trips={drafts}
              confirmId={confirmId}
              onAskDelete={setConfirmId}
              onCancelDelete={() => setConfirmId(null)}
              onDelete={async (id) => {
                await remove(id)
                setConfirmId(null)
                push('Perjalanan dihapus dari peramban ini.')
              }}
              onOpen={(id) => navigate(`/itinerary/${id}`)}
            />
          </Section>
        ) : null}

        {status === 'ready' && saved.length ? (
          <Section title="Perjalanan tersimpan" subtitle="Itinerary yang sudah Anda simpan dan rapikan.">
            <TripGrid
              trips={saved}
              confirmId={confirmId}
              onAskDelete={setConfirmId}
              onCancelDelete={() => setConfirmId(null)}
              onDelete={async (id) => {
                await remove(id)
                setConfirmId(null)
                push('Perjalanan dihapus dari peramban ini.')
              }}
              onOpen={(id) => navigate(`/itinerary/${id}`)}
            />
          </Section>
        ) : null}
      </div>
    </div>
  )
}

function Section({ title, subtitle, children }) {
  return (
    <section className="mt-10">
      <div className="flex flex-wrap items-baseline gap-3">
        <h2 className="font-sans text-[1.05rem] font-bold text-navy">{title}</h2>
        <p className="text-[0.84rem] text-muted">{subtitle}</p>
      </div>
      <div className="mt-5">{children}</div>
    </section>
  )
}

function TripGrid({ trips, confirmId, onAskDelete, onCancelDelete, onDelete, onOpen }) {
  return (
    <ul className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
      {trips.map((trip) => {
        const first = destinationById[trip.stops?.[0]?.destinationId]
        const confirming = confirmId === trip.id
        return (
          <li
            key={trip.id}
            className="group flex flex-col overflow-hidden rounded-panel border border-line bg-paper shadow-soft transition-[transform,box-shadow,border-color] duration-180 ease-natural hover:-translate-y-0.5 hover:border-sky hover:shadow-lift"
          >
            <Link to={`/itinerary/${trip.id}`} className="block p-2 pb-0" aria-label={`Buka ${trip.title}`}>
              {first ? (
                <Photo
                  src={first.photo}
                  alt={first.alt}
                  sizes="(min-width: 1280px) 360px, (min-width: 640px) 46vw, 92vw"
                  ratio="aspect-[16/10]"
                  radius="card"
                  zoom
                />
              ) : (
                <div className="aspect-[16/10] rounded-card bg-ice" />
              )}
            </Link>

            <div className="flex flex-1 flex-col p-5">
              <h3 className="font-display text-[1.2rem] leading-snug text-navy">
                <Link to={`/itinerary/${trip.id}`} className="link-subtle hover:text-ocean">
                  {trip.title}
                </Link>
              </h3>

              <dl className="mt-3 space-y-1.5 text-[0.84rem] text-body">
                <div className="flex items-center gap-2">
                  <dt className="sr-only">Tanggal</dt>
                  <CalendarDays aria-hidden="true" className="h-3.5 w-3.5 text-ocean" strokeWidth={2} />
                  <dd>
                    {formatDate(trip.startDate)} · {trip.totalDays} hari
                  </dd>
                </div>
                <div className="flex items-center gap-2">
                  <dt className="sr-only">Rute</dt>
                  <MapPin aria-hidden="true" className="h-3.5 w-3.5 text-ocean" strokeWidth={2} />
                  <dd>
                    {trip.stops?.length ?? 0} destinasi, mulai dari {trip.prefs?.origin || 'titik awal'}
                  </dd>
                </div>
                <div className="flex items-center gap-2">
                  <dt className="sr-only">Peserta dan biaya</dt>
                  <Users aria-hidden="true" className="h-3.5 w-3.5 text-ocean" strokeWidth={2} />
                  <dd>
                    {trip.prefs?.travellers ?? 1} orang · {formatRupiah(trip.costs?.total ?? 0)}
                  </dd>
                </div>
              </dl>

              <div className="mt-auto flex flex-wrap items-center gap-3 pt-5">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onOpen(trip.id)}
                  className="flex-1"
                >
                  <Pencil aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={2} />
                  Lihat dan sunting
                </Button>
                {confirming ? (
                  <span className="flex gap-2">
                    <Button variant="ghost" size="sm" onClick={onCancelDelete}>
                      Batal
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="pressable rounded-btn !border-danger/50 !text-danger hover:!border-danger hover:!bg-danger-soft"
                      onClick={() => onDelete(trip.id)}
                    >
                      Hapus
                    </Button>
                  </span>
                ) : (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => onAskDelete(trip.id)}
                    aria-label={`Hapus ${trip.title}`}
                    className="px-3 !text-muted hover:!text-danger"
                  >
                    <Trash2 aria-hidden="true" className="h-4 w-4" strokeWidth={2} />
                  </Button>
                )}
              </div>
            </div>
          </li>
        )
      })}
    </ul>
  )
}
