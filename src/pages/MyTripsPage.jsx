import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { MapPin, Trash2 } from 'lucide-react'
import DepthCard from '../components/ui/DepthCard'
import Button from '../components/ui/Button'
import { EmptyState, ErrorState } from '../components/ui/States'
import { PhotoPlaceholder } from '../components/ui/Photo'
import { SkeletonGrid } from '../components/ui/Skeleton'
import { useToast } from '../hooks/useToast'
import { useTrips } from '../hooks/useTrips'
import { destinationById } from '../data/destinations'
import { formatDate, formatRupiah } from '../lib/format'
import { responsivePhoto } from '../lib/responsivePhoto'

export default function MyTripsPage() {
  const { trips, status, error, remove, reload } = useTrips()
  const { push } = useToast()
  const navigate = useNavigate()
  const [confirmId, setConfirmId] = useState(null)
  const [filter, setFilter] = useState('all')

  const saved = trips.filter((trip) => trip.status !== 'draft')
  const drafts = trips.filter((trip) => trip.status === 'draft')
  const visibleTrips = filter === 'saved' ? saved : filter === 'draft' ? drafts : trips

  return (
    <section
      className="page-view active"
      data-route="/perjalanan"
      data-access="protected"
      data-page-name="MyTripsPage"
    >
      <div className="section-header">
        <div>
          <span className="badge">Protected · Daftar Perjalanan</span>
          <h1 className="section-title mt-2">
            Perjalanan <span>Saya</span>
          </h1>
        </div>
        <Link to="/onboarding" state={{ freshPlan: true }} className="btn btn-dark">
          + Buat Perjalanan Baru
        </Link>
      </div>

      {status === 'ready' && trips.length > 0 ? (
        <div className="mb-5 flex flex-wrap gap-2.5">
          <button
            type="button"
            aria-pressed={filter === 'all'}
            onClick={() => setFilter('all')}
            className={`chip ${filter === 'all' ? 'active' : ''}`}
          >
            Semua ({trips.length})
          </button>
          <button
            type="button"
            aria-pressed={filter === 'saved'}
            onClick={() => setFilter('saved')}
            className={`chip ${filter === 'saved' ? 'active' : ''}`}
          >
            Tersimpan ({saved.length})
          </button>
          <button
            type="button"
            aria-pressed={filter === 'draft'}
            onClick={() => setFilter('draft')}
            className={`chip ${filter === 'draft' ? 'active' : ''}`}
          >
            Draft ({drafts.length})
          </button>
        </div>
      ) : null}

      {status === 'loading' ? <SkeletonGrid count={3} /> : null}

      {status === 'error' ? (
        <ErrorState
          body={error}
          action={
            <Button variant="outline" onClick={reload}>
              Coba lagi
            </Button>
          }
        />
      ) : null}

      {status === 'ready' && trips.length === 0 ? (
        <EmptyState
          icon={MapPin}
          title="Belum ada perjalanan tersimpan"
          body="Susun rencana pertama Anda. Butuh sekitar satu menit, dan Anda tidak perlu menentukan destinasi di awal."
          action={
            <Button to="/rencana" state={{ freshPlan: true }} variant="dark">
              Mulai susun rencana
            </Button>
          }
        />
      ) : null}

      {status === 'ready' && trips.length > 0 && visibleTrips.length === 0 ? (
        <EmptyState
          icon={MapPin}
          title={filter === 'draft' ? 'Belum ada draf perjalanan' : 'Belum ada perjalanan tersimpan'}
          body="Pilih filter Semua untuk melihat seluruh daftar perjalanan Anda."
          action={
            <Button variant="outline" onClick={() => setFilter('all')}>
              Lihat semua perjalanan
            </Button>
          }
        />
      ) : null}

      {status === 'ready' && visibleTrips.length > 0 ? (
        <div className="grid-3">
          {visibleTrips.map((trip) => {
            const isDraft = trip.status === 'draft'
            const first = destinationById[trip.stops?.[0]?.destinationId]
            const confirming = confirmId === trip.id

            return (
              <DepthCard
                key={trip.id}
                as="article"
                reveal
                className="flex flex-col justify-between"
                style={isDraft ? { borderStyle: 'dashed' } : undefined}
              >
                <div>
                  {first ? (
                    <div className="dest-photo">
                      {first.photo ? (
                        <img
                          src={first.photo}
                          {...responsivePhoto(first.photo, '(min-width: 980px) 340px, 90vw')}
                          alt={first.alt}
                          loading="lazy"
                        />
                      ) : (
                        <PhotoPlaceholder
                          label={`${first.name}: gambar belum tersedia`}
                          className="bg-transparent text-old-lace"
                        />
                      )}
                      <span className={`badge ${isDraft ? 'badge-coffee' : ''}`}>
                        {isDraft ? 'Draft' : 'Tersimpan'}
                      </span>
                    </div>
                  ) : (
                    <span className={`badge mb-2.5 ${isDraft ? 'badge-coffee' : ''}`}>
                      {isDraft ? 'Draft' : 'Tersimpan'}
                    </span>
                  )}

                  <h2 className="text-lg font-bold text-cafe-noir">
                    <Link to={`/itinerary/${trip.id}`} className="hover:text-ebony">
                      {trip.title}
                    </Link>
                  </h2>

                  <p className="muted my-1.5 mb-4">
                    {trip.startDate ? formatDate(trip.startDate) : 'Belum dijadwalkan'} · {trip.totalDays} Hari ·{' '}
                    {trip.prefs?.travellers ?? 1} Orang · {formatRupiah(trip.costs?.total ?? 0)}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => navigate(`/itinerary/${trip.id}`)}
                    className={`btn btn-sm flex-1 ${isDraft ? 'btn-dark' : 'btn-ebony'}`}
                  >
                    {isDraft ? 'Lanjut Edit' : 'Buka'}
                  </button>

                  {confirming ? (
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => setConfirmId(null)}
                        className="btn btn-outline btn-sm"
                      >
                        Batal
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await remove(trip.id)
                          setConfirmId(null)
                          push('Perjalanan dihapus dari peramban ini.')
                        }}
                        className="btn btn-sm border border-[#C26D53] bg-[#FAEDEA] text-danger"
                      >
                        Konfirmasi
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmId(trip.id)}
                      aria-label={`Hapus ${trip.title}`}
                      className="btn btn-outline btn-sm"
                    >
                      <Trash2 aria-hidden="true" className="h-3.5 w-3.5 mr-0.5" />
                      <span>Hapus</span>
                    </button>
                  )}
                </div>
              </DepthCard>
            )
          })}
        </div>
      ) : null}
    </section>
  )
}
