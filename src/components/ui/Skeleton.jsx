import { Loader2 } from 'lucide-react'

export function Spinner({ label = 'Memuat' }) {
  return (
    <span className="inline-flex items-center gap-2 text-sm text-muted">
      <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" strokeWidth={2} />
      {label}
    </span>
  )
}

/** Kerangka isi saat data sedang dimuat. Ukuran menyerupai kartu aslinya. */
export function CardSkeleton() {
  return (
    <div className="overflow-hidden rounded-card border border-line bg-shell shadow-soft" aria-hidden="true">
      <div className="p-2 pb-0">
        <div className="relative aspect-[4/3] overflow-hidden rounded-card bg-ivory/[0.06]">
          <div className="absolute inset-0 animate-sweep bg-gradient-to-r from-transparent via-ivory/12 to-transparent" />
        </div>
      </div>
      <div className="space-y-3 p-5">
        <div className="h-3 w-24 rounded-pill bg-ivory/10" />
        <div className="h-5 w-3/4 rounded-pill bg-ivory/10" />
        <div className="h-3 w-full rounded-pill bg-ivory/10" />
        <div className="h-3 w-2/3 rounded-pill bg-ivory/10" />
      </div>
    </div>
  )
}

export function SkeletonGrid({ count = 6 }) {
  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3" role="status" aria-label="Memuat destinasi">
      {Array.from({ length: count }).map((_, index) => (
        <CardSkeleton key={index} />
      ))}
    </div>
  )
}
