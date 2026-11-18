import { formatRupiah } from '../../lib/format'
import { Clock, MapPin, Wallet } from 'lucide-react'
import Photo from '../ui/Photo'

/** An opaque label stays readable over destination photography. */
export function CategoryTag({ children }) {
  return (
    <span className="inline-flex items-center rounded-control bg-paper px-2.5 py-1 text-[0.68rem] font-bold uppercase tracking-[0.09em] text-navy shadow-hair">
      {children}
    </span>
  )
}

/**
 * Kartu destinasi berestetika editorial premium.
 * Kartu mengangkat sedikit saat disorot dan fotonya membesar maksimal 3%.
 */
export default function DestinationCard({ destination, action, compact = false }) {
  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-card border border-line bg-paper shadow-soft transition-[transform,box-shadow,border-color] duration-180 ease-natural hover:-translate-y-0.5 hover:border-sky hover:shadow-lift">
      <div className="relative p-2 pb-0">
        <Photo
          src={destination.photo}
          alt={destination.alt}
          sizes="(min-width: 1280px) 360px, (min-width: 1024px) 30vw, (min-width: 640px) 46vw, 92vw"
          ratio={compact ? 'aspect-[5/4]' : 'aspect-[4/3]'}
          radius="card"
          zoom
        />
        <div className="absolute left-4 top-4">
          <CategoryTag>{destination.category}</CategoryTag>
        </div>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <p className="flex items-center gap-1.5 text-[0.74rem] font-semibold uppercase tracking-[0.08em] text-muted">
          <MapPin aria-hidden="true" className="h-3.5 w-3.5 text-ocean" strokeWidth={2} />
          <span className="text-body">{destination.area}, {destination.province}</span>
        </p>
        <h3 className="mt-2.5 font-display text-[1.32rem] leading-snug text-navy">{destination.name}</h3>
        <p className="mt-2 text-[0.9rem] leading-relaxed text-body">{destination.tagline}</p>

        <dl className="mt-5 flex flex-wrap gap-x-6 gap-y-2 border-t border-line pt-4 text-[0.82rem]">
          <div className="flex items-center gap-1.5">
            <dt className="sr-only">Estimasi biaya</dt>
            <Wallet aria-hidden="true" className="h-3.5 w-3.5 text-ocean" strokeWidth={2} />
            <dd className="font-semibold text-navy">{formatRupiah(destination.budgetFrom, { compact: true })}</dd>
            <span className="text-muted">per orang, contoh</span>
          </div>
          <div className="flex items-center gap-1.5">
            <dt className="sr-only">Durasi ideal</dt>
            <Clock aria-hidden="true" className="h-3.5 w-3.5 text-ocean" strokeWidth={2} />
            <dd className="font-semibold text-navy">{destination.daysIdeal} hari</dd>
            <span className="text-muted">ideal</span>
          </div>
        </dl>

        <div className="mt-auto pt-5">{action}</div>
      </div>
    </article>
  )
}
