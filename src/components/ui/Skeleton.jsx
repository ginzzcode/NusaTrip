import { Loader2 } from 'lucide-react'

export function Spinner({ label = 'Memuat' }) {
  return (
    <span className="inline-flex items-center gap-2 text-sm font-medium text-coffee">
      <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin text-ebony" strokeWidth={2} />
      {label}
    </span>
  )
}

/** Kerangka isi saat data sedang dimuat. Ukuran menyerupai kartu aslinya. */
export function CardSkeleton() {
  return (
    <div className="card overflow-hidden p-5" aria-hidden="true">
      <div className="relative h-[158px] overflow-hidden rounded-[15px] bg-grullo/20">
        <div className="absolute inset-0 animate-sweep bg-gradient-to-r from-transparent via-white/50 to-transparent" />
      </div>
      <div className="mt-4 space-y-3">
        <div className="h-3 w-24 rounded-pill bg-grullo/30" />
        <div className="h-5 w-3/4 rounded-pill bg-grullo/30" />
        <div className="h-3 w-full rounded-pill bg-grullo/20" />
        <div className="h-3 w-2/3 rounded-pill bg-grullo/20" />
      </div>
    </div>
  )
}

export function SkeletonGrid({ count = 6 }) {
  return (
    <div className="grid-3" role="status" aria-label="Memuat destinasi">
      {Array.from({ length: count }).map((_, index) => (
        <CardSkeleton key={index} />
      ))}
    </div>
  )
}
